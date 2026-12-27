using System.Diagnostics;
using System.Globalization;
using System.Text.Json;
using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Services.Toolbox;

public class ToolboxJavspService(IServiceScopeFactory scopeFactory, ToolboxEngine engine)
{
    private readonly object _lock = new();
    private readonly List<JavspLogEntry> _logs = new();
    private Process? _process;
    private string? _inputFile;
    private bool _stopRequested;
    private long _nextLogSeq;
    private JavspStateResponse _state = new();

    private sealed class EngineMovieResult
    {
        public string ImdbId { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Plot { get; set; } = string.Empty;
        public string ReleaseDate { get; set; } = string.Empty;
        public string Duration { get; set; } = string.Empty;
        public string Studio { get; set; } = string.Empty;
        public string Director { get; set; } = string.Empty;
        public List<string> Genres { get; set; } = new();
        public List<string> Actors { get; set; } = new();
        public string? PosterPath { get; set; }
        public string? FanartPath { get; set; }
        public string? NfoPath { get; set; }
        public bool HasNfoWritten { get; set; }
        public string Error { get; set; } = string.Empty;
    }

    private sealed class TargetFilter
    {
        public string ImdbId { get; set; } = string.Empty;
        public string VideoPath { get; set; } = string.Empty;
        public bool HasNfo { get; set; }
    }

    public bool IsRunning
    {
        get
        {
            lock (_lock) return _state.Status == "running";
        }
    }

    public async Task StartAsync(string directory, bool force)
    {
        lock (_lock)
        {
            if (_state.Status == "running")
                throw new InvalidOperationException("已有刮削任务在运行。");
            _stopRequested = false;
            _logs.Clear();
            _state = new JavspStateResponse
            {
                Status = "running",
                Directory = directory,
                Force = force,
                StartedAt = DateTime.Now,
            };
        }

        try
        {
            using var scope = scopeFactory.CreateScope();
            var settingsStore = scope.ServiceProvider.GetRequiredService<SettingsStore>();
            var settings = await ToolboxSettingsHelper.LoadJavspAsync(settingsStore);
            var movieDirectory = (await settingsStore.GetAsync("MovieDirectory") ?? "").Trim();
            var allLibraryDirs = FileScannerService.SplitDirectories(
                !string.IsNullOrWhiteSpace(settings.LibraryDirectory)
                    ? settings.LibraryDirectory
                    : movieDirectory);
            var primaryLibraryDir = allLibraryDirs.FirstOrDefault(Directory.Exists)
                ?? allLibraryDirs.FirstOrDefault()
                ?? string.Empty;
            var scanner = scope.ServiceProvider.GetRequiredService<FileScannerService>();
            var cleanScanDir = FileScannerService.NormalizeDirectoryPath(directory);
            var scan = scanner.ScanFiles(cleanScanDir, -1, true);
            var targets = scan.Movies
                .Select(m => new TargetFilter
                {
                    ImdbId = m.ImdbId,
                    VideoPath = m.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "",
                    HasNfo = m.HasNfo,
                })
                .Where(t => !string.IsNullOrWhiteSpace(t.VideoPath))
                .ToList();

            if (targets.Count == 0)
                throw new InvalidOperationException("目录中未发现可识别番号的视频。");

            lock (_lock)
            {
                _state.Total = targets.Count;
            }
            AddLog("info", $"开始刮削目录: {cleanScanDir}，发现 {targets.Count} 个目标");
            if (string.IsNullOrWhiteSpace(primaryLibraryDir))
                AddLog("warn", "未配置落盘目录（影片目录），刮削后不会移动文件");
            else
                AddLog("info", $"落盘目录: {primaryLibraryDir}（刮削完成后自动移动并入库）");
            if (string.IsNullOrWhiteSpace(settings.ProxyUrl))
                AddLog("warn", "未配置代理，将直连抓取站点");
            else
                AddLog("info", $"使用代理: {settings.ProxyUrl}");

            var payload = new
            {
                command = "javsp_scan",
                javspDir = engine.JavspDir,
                targets = targets.Select(t => new { imdbId = t.ImdbId, videoPath = t.VideoPath, hasNfo = t.HasNfo }).ToList(),
                force,
                writeNfo = settings.WriteNfo,
                downloadImages = settings.DownloadImages,
                javsp = new
                {
                    proxyUrl = settings.ProxyUrl,
                    timeoutSeconds = settings.TimeoutSeconds,
                    retry = settings.Retry,
                    sleepSeconds = settings.SleepSeconds,
                    hardworking = settings.Hardworking,
                    highresCover = settings.HighresCover,
                    normalizeActressName = settings.NormalizeActressName,
                    normalCrawlers = settings.NormalCrawlers,
                    fc2Crawlers = settings.Fc2Crawlers,
                    cidCrawlers = settings.CidCrawlers,
                },
            };

            var (process, inputFile) = engine.Start(payload);
            lock (_lock)
            {
                _process = process;
                _inputFile = inputFile;
            }
            var videoLocations = scan.Movies
                .GroupBy(m => m.ImdbId, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(
                    g => g.Key,
                    g => g.First().MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries).ToList(),
                    StringComparer.OrdinalIgnoreCase);
            _ = Task.Run(() => RunAsync(process, videoLocations, primaryLibraryDir, allLibraryDirs));
        }
        catch (Exception ex)
        {
            lock (_lock)
            {
                _state.Status = "failed";
                _state.Error = ex.Message;
                _state.FinishedAt = DateTime.Now;
                _process = null;
            }
            AddLog("error", ex.Message);
            throw;
        }
    }

    public void Stop()
    {
        Process? process;
        lock (_lock)
        {
            if (_state.Status != "running") return;
            _stopRequested = true;
            process = _process;
        }
        AddLog("warn", "收到停止请求，正在终止刮削引擎…");
        ToolboxEngine.Kill(process);
    }

    private async Task RunAsync(
        Process process,
        Dictionary<string, List<string>> videoLocations,
        string primaryLibraryDir,
        List<string> allLibraryDirs)
    {
        var details = new List<EngineMovieResult>();
        var error = string.Empty;
        var exitCode = -1;

        try
        {
            exitCode = await ToolboxEngine.StreamAsync(process, element =>
            {
                var type = element.TryGetProperty("type", out var t) ? t.GetString() : null;
                switch (type)
                {
                    case "log":
                        AddLog(GetString(element, "level", "info"), GetString(element, "message"));
                        break;
                    case "progress":
                    {
                        lock (_lock)
                        {
                            _state.Current = GetInt(element, "current");
                            _state.Total = GetInt(element, "total");
                            _state.CurrentLabel = GetString(element, "label");
                        }
                        break;
                    }
                    case "result":
                    {
                        var result = ParseResult(element);
                        details.Add(result);
                        lock (_lock)
                        {
                            _state.Results.Add(new JavspResultDto
                            {
                                ImdbId = result.ImdbId,
                                Title = result.Title,
                                Status = result.Status,
                                Error = result.Error,
                            });
                            if (result.Status == "ok") _state.Ok++;
                            else if (result.Status == "skipped") _state.Skipped++;
                            else _state.Failed++;
                        }
                        break;
                    }
                    case "error":
                        error = GetString(element, "message");
                        break;
                }
            }, line =>
            {
                var level = line.Contains("Traceback", StringComparison.OrdinalIgnoreCase) ||
                            line.StartsWith("Error", StringComparison.OrdinalIgnoreCase)
                    ? "error"
                    : "warn";
                AddLog(level, line);
            });
        }
        catch (Exception ex)
        {
            error = ex.Message;
        }
        finally
        {
            try { process.Dispose(); } catch { /* ignore */ }
        }

        var stopped = false;
        lock (_lock)
        {
            stopped = _stopRequested;
            _process = null;
        }

        if (!stopped && exitCode == 0 && string.IsNullOrEmpty(error))
        {
            try
            {
                var applied = await ApplyResultsAsync(details, videoLocations, primaryLibraryDir, allLibraryDirs);
                if (applied > 0)
                    AddLog("info", $"已自动入库/更新 {applied} 部影片的数据库记录");
                lock (_lock)
                {
                    _state.Status = "done";
                    _state.Current = _state.Total;
                    _state.FinishedAt = DateTime.Now;
                }
            }
            catch (Exception ex)
            {
                AddLog("error", $"写回数据库失败: {ex.Message}");
                lock (_lock)
                {
                    _state.Status = "failed";
                    _state.Error = ex.Message;
                    _state.FinishedAt = DateTime.Now;
                }
            }
        }
        else
        {
            var message = stopped ? "" : (string.IsNullOrEmpty(error) ? $"引擎退出码 {exitCode}" : error);
            if (!string.IsNullOrEmpty(message)) AddLog("error", message);
            lock (_lock)
            {
                _state.Status = stopped ? "stopped" : "failed";
                _state.Error = message;
                _state.FinishedAt = DateTime.Now;
            }
        }

        ToolboxEngine.TryDelete(_inputFile);
        _inputFile = null;
    }

    private async Task<int> ApplyResultsAsync(
        List<EngineMovieResult> details,
        Dictionary<string, List<string>> videoLocations,
        string primaryLibraryDir,
        List<string> allLibraryDirs)
    {
        var okResults = details.Where(r => r.Status == "ok" && !string.IsNullOrWhiteSpace(r.ImdbId)).ToList();
        if (okResults.Count == 0) return 0;

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var movieService = scope.ServiceProvider.GetRequiredService<MovieService>();
        var ids = okResults.Select(r => r.ImdbId).Distinct().ToList();
        var existing = await db.Movies
            .Where(m => ids.Contains(m.ImdbId))
            .ToDictionaryAsync(m => m.ImdbId);

        var movies = new List<Movie>();
        foreach (var r in okResults)
        {
            existing.TryGetValue(r.ImdbId, out var ex);
            var sourceVideos = videoLocations.GetValueOrDefault(r.ImdbId) ?? new List<string>();
            var sourceVideo = sourceVideos.FirstOrDefault() ?? "";
            var finalVideos = new List<string>(sourceVideos);
            var posterPath = r.PosterPath;
            var fanartPath = r.FanartPath;
            var moved = false;

            var alreadyInLibrary = !string.IsNullOrWhiteSpace(sourceVideo) &&
                allLibraryDirs.Any(d => IsUnderDirectory(sourceVideo, d));

            if (!string.IsNullOrWhiteSpace(primaryLibraryDir) &&
                !string.IsNullOrWhiteSpace(sourceVideo) &&
                System.IO.File.Exists(sourceVideo) &&
                !alreadyInLibrary)
            {
                try
                {
                    var destDir = BuildDestinationDirectory(primaryLibraryDir, r);
                    Directory.CreateDirectory(destDir);
                    var movedVideos = new List<string>();
                    foreach (var sv in sourceVideos.Where(File.Exists))
                    {
                        var destVideo = Path.Combine(destDir, Path.GetFileName(sv));
                        if (!string.Equals(Path.GetFullPath(sv), Path.GetFullPath(destVideo), StringComparison.OrdinalIgnoreCase))
                            File.Move(sv, destVideo, overwrite: true);
                        movedVideos.Add(destVideo);

                        var svDir = Path.GetDirectoryName(sv);
                        var svStem = Path.GetFileNameWithoutExtension(sv);
                        if (!string.IsNullOrEmpty(svDir))
                        {
                            foreach (var ext in new[] { ".srt", ".ass", ".vtt" })
                            {
                                var sub = Path.Combine(svDir, svStem + ext);
                                if (File.Exists(sub))
                                    MoveCompanion(sub, destDir);
                            }
                        }
                    }

                    if (movedVideos.Count > 0)
                    {
                        finalVideos = movedVideos;
                        moved = true;
                    }

                    MoveCompanion(r.NfoPath, destDir);
                    AddLog("info", $"已移动到落盘目录: {r.ImdbId} -> {destDir}");
                }
                catch (Exception moveEx)
                {
                    AddLog("error", $"移动文件失败 {r.ImdbId}: {moveEx.Message}");
                }
            }

            var videoPath = finalVideos.FirstOrDefault() ?? sourceVideo;
            var isNowInLibrary = !string.IsNullOrWhiteSpace(videoPath) &&
                allLibraryDirs.Any(d => IsUnderDirectory(videoPath, d));
            if (isNowInLibrary)
            {
                var finalDir = Path.GetDirectoryName(videoPath);
                if (!string.IsNullOrEmpty(finalDir))
                {
                    posterPath = MoveImageCompanion(r.PosterPath, finalDir, "poster.jpg");
                    fanartPath = MoveImageCompanion(r.FanartPath, finalDir, "fanart.jpg");
                }
            }

            var year = 0;
            if (r.ReleaseDate.Length >= 4) int.TryParse(r.ReleaseDate[..4], out year);
            var runtime = 0;
            if (!int.TryParse(r.Duration, out runtime))
            {
                if (double.TryParse(r.Duration, NumberStyles.Any, CultureInfo.InvariantCulture, out var d))
                    runtime = (int)Math.Round(d);
            }

            var dateAdded = !string.IsNullOrEmpty(ex?.DateAdded)
                ? ex!.DateAdded
                : (videoPath.Length > 0 && System.IO.File.Exists(videoPath)
                    ? System.IO.File.GetCreationTime(videoPath).ToString("yyyy-MM-dd")
                    : DateTime.Now.ToString("yyyy-MM-dd"));

            var existingLocValid = !string.IsNullOrWhiteSpace(ex?.MovieLocation) &&
                ex!.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries).Any(File.Exists);
            var finalMovieLocation = moved
                ? string.Join("|", finalVideos)
                : (existingLocValid ? ex!.MovieLocation : string.Join("|", finalVideos));

            var movie = new Movie
            {
                ImdbId = r.ImdbId,
                Title = string.IsNullOrWhiteSpace(r.Title) ? r.ImdbId : $"{r.ImdbId} {r.Title.Trim()}",
                Plot = r.Plot,
                Year = year,
                Runtime = runtime,
                Director = r.Director,
                Studio = r.Studio,
                PosterFileLocation = !string.IsNullOrEmpty(posterPath) ? posterPath : ex?.PosterFileLocation ?? "",
                FanArtLocation = !string.IsNullOrEmpty(fanartPath) ? fanartPath : ex?.FanArtLocation ?? "",
                MovieLocation = finalMovieLocation,
                DateAdded = dateAdded,
                ReleaseDate = r.ReleaseDate,
                HasNfo = r.HasNfoWritten || (ex?.HasNfo ?? false),
            };

            foreach (var actor in r.Actors.Where(a => !string.IsNullOrWhiteSpace(a)).Distinct())
                movie.MovieActors.Add(new MovieActor { ImdbId = r.ImdbId, Actor = new Actor { Name = actor.Trim() } });
            foreach (var genre in r.Genres.Where(g => !string.IsNullOrWhiteSpace(g)).Distinct())
            {
                movie.MovieGenres.Add(new MovieGenre { ImdbId = r.ImdbId, Genre = new Genre { Name = genre.Trim() } });
                movie.MovieTags.Add(new MovieTag { ImdbId = r.ImdbId, Tag = new Tag { Name = genre.Trim() } });
            }
            movies.Add(movie);
        }

        await movieService.InsertMoviesAsync(movies, false, true);
        return movies.Count;
    }

    private static string BuildDestinationDirectory(string libraryDirectory, EngineMovieResult r)
    {
        var actress = r.Actors.FirstOrDefault(a => !string.IsNullOrWhiteSpace(a))?.Trim();
        if (string.IsNullOrWhiteSpace(actress)) actress = "#未知女优";
        var title = string.IsNullOrWhiteSpace(r.Title) ? "" : r.Title.Trim();
        var folder = string.IsNullOrWhiteSpace(title) ? $"[{r.ImdbId}]" : $"[{r.ImdbId}] {title}";
        if (folder.Length > 80) folder = folder[..80].TrimEnd();
        return Path.Combine(libraryDirectory, SafeFolderName(actress), SafeFolderName(folder));
    }

    private static string SafeFolderName(string name)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var chars = name.Select(c => invalid.Contains(c) ? '_' : c).ToArray();
        var result = new string(chars).Trim().TrimEnd('.');
        return string.IsNullOrEmpty(result) ? "_" : result;
    }

    private static bool IsUnderDirectory(string filePath, string directory)
    {
        try
        {
            var fullFile = Path.GetFullPath(filePath);
            var fullDir = Path.GetFullPath(directory).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
                          + Path.DirectorySeparatorChar;
            return fullFile.StartsWith(fullDir, StringComparison.OrdinalIgnoreCase);
        }
        catch
        {
            return false;
        }
    }

    private static string? MoveCompanion(string? path, string destDir)
    {
        if (string.IsNullOrWhiteSpace(path) || !System.IO.File.Exists(path)) return path;
        try
        {
            var dest = Path.Combine(destDir, Path.GetFileName(path));
            if (!string.Equals(Path.GetFullPath(path), Path.GetFullPath(dest), StringComparison.OrdinalIgnoreCase))
                File.Move(path, dest, overwrite: true);
            return dest;
        }
        catch
        {
            return path;
        }
    }

    private static string? MoveImageCompanion(string? path, string destDir, string fileName)
    {
        if (string.IsNullOrWhiteSpace(path) || !System.IO.File.Exists(path)) return path;
        try
        {
            var dest = Path.Combine(destDir, fileName);
            if (!string.Equals(Path.GetFullPath(path), Path.GetFullPath(dest), StringComparison.OrdinalIgnoreCase))
                File.Move(path, dest, overwrite: true);
            return dest;
        }
        catch
        {
            return path;
        }
    }

    private static EngineMovieResult ParseResult(JsonElement element)
    {
        List<string> ReadList(string name)
        {
            if (!element.TryGetProperty(name, out var p) || p.ValueKind != JsonValueKind.Array) return new();
            return p.EnumerateArray()
                .Where(x => x.ValueKind == JsonValueKind.String)
                .Select(x => x.GetString() ?? "")
                .ToList();
        }

        return new EngineMovieResult
        {
            ImdbId = GetString(element, "imdbId"),
            Status = GetString(element, "status", "failed"),
            Title = GetString(element, "title"),
            Plot = GetString(element, "plot"),
            ReleaseDate = GetString(element, "releaseDate"),
            Duration = GetString(element, "duration"),
            Studio = GetString(element, "studio"),
            Director = GetString(element, "director"),
            Genres = ReadList("genres"),
            Actors = ReadList("actors"),
            PosterPath = GetNullableString(element, "posterPath"),
            FanartPath = GetNullableString(element, "fanartPath"),
            NfoPath = GetNullableString(element, "nfoPath"),
            HasNfoWritten = element.TryGetProperty("hasNfoWritten", out var n) && n.ValueKind == JsonValueKind.True,
            Error = GetString(element, "error"),
        };
    }

    private static string GetString(JsonElement element, string name, string fallback = "")
    {
        if (!element.TryGetProperty(name, out var p)) return fallback;
        if (p.ValueKind == JsonValueKind.String) return p.GetString() ?? fallback;
        if (p.ValueKind == JsonValueKind.Number) return p.GetRawText();
        return fallback;
    }

    private static string? GetNullableString(JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var p) || p.ValueKind == JsonValueKind.Null) return null;
        return p.ValueKind == JsonValueKind.String ? p.GetString() : null;
    }

    private static int GetInt(JsonElement element, string name) =>
        element.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number && p.TryGetInt32(out var v)
            ? v
            : 0;

    private void AddLog(string level, string message)
    {
        if (string.IsNullOrWhiteSpace(message)) return;
        var normalizedLevel = level switch
        {
            "warn" or "warning" => "warn",
            "error" or "critical" => "error",
            "debug" => "debug",
            "success" => "success",
            _ => "info",
        };
        lock (_lock)
        {
            _nextLogSeq++;
            _logs.Add(new JavspLogEntry
            {
                Seq = _nextLogSeq,
                Time = DateTime.Now.ToString("HH:mm:ss"),
                Level = normalizedLevel,
                Message = message.Trim(),
            });
            if (_logs.Count > 3000)
                _logs.RemoveRange(0, _logs.Count - 3000);
        }
    }

    public JavspStateResponse GetState(long afterLog = 0)
    {
        lock (_lock)
        {
            return new JavspStateResponse
            {
                Status = _state.Status,
                Directory = _state.Directory,
                Force = _state.Force,
                StartedAt = _state.StartedAt,
                FinishedAt = _state.FinishedAt,
                Total = _state.Total,
                Current = _state.Current,
                CurrentLabel = _state.CurrentLabel,
                Ok = _state.Ok,
                Skipped = _state.Skipped,
                Failed = _state.Failed,
                Error = _state.Error,
                NextLogSeq = _nextLogSeq,
                Logs = _logs.Where(l => l.Seq > afterLog).ToList(),
                Results = _state.Results.ToList(),
            };
        }
    }
}
