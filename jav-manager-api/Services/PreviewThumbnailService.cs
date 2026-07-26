using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.RegularExpressions;
using Serilog;

namespace jav_manager_api.Services;

public class PreviewThumbnailService
{
    private static readonly SemaphoreSlim _genSemaphore = new(1, 1);
    private static readonly ConcurrentDictionary<string, PreviewProgress> _progress = new();

    // 首帧封面：限制并发（网格一次会请求大量封面，避免 FFmpeg 进程风暴），并按 imdbId 去重。
    private static readonly SemaphoreSlim _frameSemaphore = new(3, 3);
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> _frameLocks = new();

    public class PreviewProgress
    {
        public string Status { get; set; } = "generating";
        public double Progress { get; set; }
        public string? Error { get; set; }
    }

    public PreviewProgress? GetProgress(string imdbId)
    {
        _progress.TryGetValue(imdbId, out var p);
        return p;
    }

    public string? GetPreviewVttPath(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var vttPath = Path.Combine(dir, $"{imdbId}-thumbnails.vtt");
        var spritePath = Path.Combine(dir, $"{imdbId}-sprite.jpg");

        if (File.Exists(vttPath) && File.Exists(spritePath) && HasValidVttFormat(vttPath))
            return vttPath;

        return null;
    }

    private static bool HasValidVttFormat(string vttPath)
    {
        try
        {
            var lines = File.ReadAllLines(vttPath);
            for (var i = 3; i < lines.Length; i++)
            {
                var line = lines[i].Trim();
                if (string.IsNullOrEmpty(line)) continue;
                if (line.Contains("-->")) continue;
                return line.StartsWith("/api/");
            }
        }
        catch
        {
            return false;
        }
        return false;
    }

    /// <summary>
    /// 为无 NFO/封面的影片（如 FC2）懒加载首帧作为封面。
    /// 已存在则直接返回；否则抽取一帧到 &lt;影片目录&gt;/.preview/&lt;imdbId&gt;-firstframe.jpg。
    /// </summary>
    public async Task<string?> GetOrCreateFirstFrameAsync(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var framePath = Path.Combine(dir, $"{imdbId}-firstframe.jpg");
        if (File.Exists(framePath)) return framePath;
        if (string.IsNullOrEmpty(movieFilePath) || !File.Exists(movieFilePath)) return null;

        var ffmpegPath = FindFfmpeg();
        if (ffmpegPath == null)
        {
            Log.Debug("FFmpeg not found, skipping first-frame extraction for {ImdbId}", imdbId);
            return null;
        }

        var perLock = _frameLocks.GetOrAdd(imdbId, _ => new SemaphoreSlim(1, 1));
        await perLock.WaitAsync();
        try
        {
            if (File.Exists(framePath)) return framePath;
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);

            var acquired = await _frameSemaphore.WaitAsync(TimeSpan.FromMinutes(2));
            if (!acquired)
            {
                Log.Warning("First-frame extraction timed out waiting for a slot for {ImdbId}", imdbId);
                return null;
            }
            try
            {
                // 跳过片头黑帧/logo：定位到时长 10% 处（上限 120s）。短片则取首帧。
                var duration = GetVideoDuration(movieFilePath, ffmpegPath);
                var seek = duration > 5 ? Math.Min(duration * 0.1, 120.0) : 0.0;
                var ok = await ExtractSingleFrameAsync(ffmpegPath, movieFilePath, framePath, seek, imdbId);
                return ok && File.Exists(framePath) ? framePath : null;
            }
            finally
            {
                _frameSemaphore.Release();
            }
        }
        finally
        {
            perLock.Release();
            _frameLocks.TryRemove(imdbId, out _);
        }
    }

    private static async Task<bool> ExtractSingleFrameAsync(
        string ffmpegPath, string inputPath, string outputPath, double seekSeconds, string imdbId)
    {
        var ss = seekSeconds > 0
            ? $"-ss {seekSeconds.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)} "
            : "";
        var args = $"{ss}-y -i \"{inputPath}\" -frames:v 1 -q:v 3 -vf scale=600:-2 -an \"{outputPath}\"";

        try
        {
            var process = new Process
            {
                StartInfo = new ProcessStartInfo
                {
                    FileName = ffmpegPath,
                    Arguments = args,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                }
            };
            process.Start();
            var stderrTask = process.StandardError.ReadToEndAsync();
            await process.WaitForExitAsync();
            var stderr = await stderrTask;

            if (process.ExitCode != 0)
            {
                Log.Warning("First-frame ffmpeg failed for {ImdbId} (exit {Code}): {Error}",
                    imdbId, process.ExitCode, stderr[..Math.Min(stderr.Length, 300)]);
                return false;
            }
            return true;
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "First-frame extraction error for {ImdbId}", imdbId);
            return false;
        }
    }

    public string? GetSpritePath(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var path = Path.Combine(dir, $"{imdbId}-sprite.jpg");
        return File.Exists(path) ? path : null;
    }

    public (int Count, int Width, int Height, int Column)? GetPreviewInfo(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var vttPath = Path.Combine(dir, $"{imdbId}-thumbnails.vtt");
        var spritePath = Path.Combine(dir, $"{imdbId}-sprite.jpg");

        if (!File.Exists(vttPath) || !File.Exists(spritePath) || !HasValidVttFormat(vttPath))
            return null;

        var count = CountVttEntries(vttPath);
        return (count, 160, 90, 10);
    }

    private static int CountVttEntries(string vttPath)
    {
        var count = 0;
        foreach (var line in File.ReadLines(vttPath))
        {
            if (line.Contains("#xywh=")) count++;
        }
        return count;
    }

    public async Task<string?> GeneratePreviewAsync(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var vttPath = Path.Combine(dir, $"{imdbId}-thumbnails.vtt");
        var spritePath = Path.Combine(dir, $"{imdbId}-sprite.jpg");

        if (File.Exists(vttPath) && File.Exists(spritePath) && HasValidVttFormat(vttPath))
            return vttPath;

        var ffmpegPath = FindFfmpeg();
        if (ffmpegPath == null)
        {
            Log.Debug("FFmpeg not found, skipping preview generation for {ImdbId}", imdbId);
            return null;
        }

        if (!Directory.Exists(dir))
            Directory.CreateDirectory(dir);

        var acquired = await _genSemaphore.WaitAsync(TimeSpan.FromMinutes(5));
        if (!acquired)
        {
            Log.Warning("Preview generation timeout waiting for lock for {ImdbId}", imdbId);
            return null;
        }

        try
        {
            if (File.Exists(vttPath) && File.Exists(spritePath) && HasValidVttFormat(vttPath))
                return vttPath;

            var interval = 10;
            var thumbWidth = 160;
            var thumbHeight = 90;
            var columns = 10;
            var duration = GetVideoDuration(movieFilePath, ffmpegPath);
            if (duration <= 0)
            {
                Log.Warning("Could not determine video duration for {ImdbId}", imdbId);
                return null;
            }
            var count = (int)Math.Ceiling(duration / interval);
            var rows = (int)Math.Ceiling((double)count / columns);

            if (!File.Exists(spritePath))
            {
                var tileFilter = $"fps=1/{interval},scale={thumbWidth}:{thumbHeight},tile={columns}x{rows}";

                Log.Debug("Generating preview sprite for {ImdbId}: {Count} thumbs, {Cols}x{Rows} tile", imdbId, count, columns, rows);

                _progress[imdbId] = new PreviewProgress { Status = "generating", Progress = 0 };

                var progressAction = new Action<double>(pct =>
                {
                    if (_progress.TryGetValue(imdbId, out var p))
                        p.Progress = pct;
                });

                var hwMethods = new[] { "cuda", "d3d11va", "auto", null };
                var success = false;
                foreach (var hw in hwMethods)
                {
                    _progress[imdbId].Progress = 0;
                    success = await RunFfmpegAsync(ffmpegPath, movieFilePath, tileFilter, spritePath, imdbId, duration, hwMethod: hw, onProgress: progressAction);
                    if (success && File.Exists(spritePath)) break;
                    if (hw != null)
                        Log.Debug("FFmpeg {Method} failed for {ImdbId}, trying next method", hw, imdbId);
                }

                if (!success || !File.Exists(spritePath))
                {
                    _progress[imdbId] = new PreviewProgress { Status = "failed", Error = "FFmpeg generation failed" };
                    return null;
                }

                _progress[imdbId] = new PreviewProgress { Status = "completed", Progress = 100 };

                Log.Information("Preview sprite generated for {ImdbId}: {Count} thumbs, {Size}KB", imdbId, count, new FileInfo(spritePath).Length / 1024);
            }

            GenerateThumbnailVtt(vttPath, imdbId, duration, interval, thumbWidth, thumbHeight, columns, count);
            return vttPath;
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Error generating preview for {ImdbId}", imdbId);
            _progress[imdbId] = new PreviewProgress { Status = "failed", Error = ex.Message };
            return null;
        }
        finally
        {
            _genSemaphore.Release();
        }
    }

    private static void GenerateThumbnailVtt(string vttPath, string imdbId, double duration,
        int interval, int thumbWidth, int thumbHeight, int columns, int count)
    {
        var spriteUrl = $"/api/stream/{imdbId}/preview.jpg";
        var sb = new System.Text.StringBuilder();
        sb.AppendLine("WEBVTT");
        sb.AppendLine();

        for (var i = 0; i < count; i++)
        {
            var startTime = TimeSpan.FromSeconds(i * interval);
            var endSeconds = Math.Min((i + 1) * interval, duration);
            var endTime = TimeSpan.FromSeconds(endSeconds);
            var col = i % columns;
            var row = i / columns;
            var x = col * thumbWidth;
            var y = row * thumbHeight;

            sb.AppendLine($"{startTime:hh\\:mm\\:ss\\.fff} --> {endTime:hh\\:mm\\:ss\\.fff}");
            sb.AppendLine($"{spriteUrl}#xywh={x},{y},{thumbWidth},{thumbHeight}");
            sb.AppendLine();
        }

        File.WriteAllText(vttPath, sb.ToString(), System.Text.Encoding.UTF8);
    }

    private static async Task<bool> RunFfmpegAsync(
        string ffmpegPath, string inputPath, string vfFilter, string outputPath,
        string imdbId, double totalDuration, string? hwMethod, Action<double>? onProgress = null)
    {
        var hwAccel = hwMethod != null ? $"-hwaccel {hwMethod} " : "";
        var args = $"{hwAccel}-y -i \"{inputPath}\" -vf \"{vfFilter}\" -q:v 5 -an -progress pipe:1 -nostats \"{outputPath}\"";
        var msRegex = new Regex(@"^out_time_ms=(\d+)", RegexOptions.Compiled);

        var process = new Process
        {
            StartInfo = new ProcessStartInfo
            {
                FileName = ffmpegPath,
                Arguments = args,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            }
        };

        process.Start();

        var stderrTask = process.StandardError.ReadToEndAsync();

        if (onProgress != null)
        {
            string? line;
            while ((line = await process.StandardOutput.ReadLineAsync()) != null)
            {
                var match = msRegex.Match(line);
                if (match.Success && long.TryParse(match.Groups[1].Value, out var us))
                {
                    var seconds = us / 1_000_000.0;
                    var pct = Math.Min(99.9, seconds / totalDuration * 100.0);
                    onProgress(Math.Round(pct, 1));
                }
            }
        }

        await process.WaitForExitAsync();
        var stderr = await stderrTask;

        if (process.ExitCode != 0)
        {
            Log.Warning("FFmpeg failed for {ImdbId} (exit {Code}, hw={Method}): {Error}",
                imdbId, process.ExitCode, hwMethod ?? "cpu", stderr[..Math.Min(stderr.Length, 500)]);
            return false;
        }

        return true;
    }

    private static double GetVideoDuration(string filePath, string ffmpegPath)
    {
        var ffDir = Path.GetDirectoryName(ffmpegPath);
        var ffprobePath = ffDir != null ? Path.Combine(ffDir, "ffprobe.exe") : null;

        if (ffprobePath == null || !File.Exists(ffprobePath))
            ffprobePath = ffmpegPath.Replace("ffmpeg.exe", "ffprobe.exe", StringComparison.OrdinalIgnoreCase);

        if (!File.Exists(ffprobePath))
            return 0;

        var args = $"-v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 \"{filePath}\"";

        try
        {
            var process = new Process
            {
                StartInfo = new ProcessStartInfo
                {
                    FileName = ffprobePath,
                    Arguments = args,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                }
            };
            process.Start();
            var output = process.StandardOutput.ReadToEnd().Trim();
            process.WaitForExit(5000);

            if (double.TryParse(output, System.Globalization.NumberStyles.Any,
                    System.Globalization.CultureInfo.InvariantCulture, out var duration))
                return duration;

            return 0;
        }
        catch
        {
            return 0;
        }
    }

    private static string? FindFfmpeg()
    {
        var pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
        var fromPath = pathEnv.Split(Path.PathSeparator)
            .Select(p => Path.Combine(p.Trim(), "ffmpeg.exe"))
            .FirstOrDefault(File.Exists);
        if (fromPath != null) return fromPath;

        var commonPaths = new[]
        {
            @"C:\ffmpeg\bin\ffmpeg.exe",
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"ffmpeg\bin\ffmpeg.exe"),
        };

        foreach (var p in commonPaths)
            if (File.Exists(p)) return p;

        foreach (var drive in DriveInfo.GetDrives())
        {
            try
            {
                var portableDir = Path.Combine(drive.RootDirectory.FullName, "Software_Portabal");
                if (!Directory.Exists(portableDir)) continue;
                foreach (var subDir in Directory.GetDirectories(portableDir, "ffmpeg*", SearchOption.TopDirectoryOnly))
                {
                    var exe = Path.Combine(subDir, "bin", "ffmpeg.exe");
                    if (File.Exists(exe)) return exe;
                }
            }
            catch
            {
                // skip inaccessible drives
            }
        }

        return null;
    }

    private static string GetPreviewDir(string movieFilePath)
    {
        var dir = Path.GetDirectoryName(movieFilePath) ?? "";
        return Path.Combine(dir, ".preview");
    }
}
