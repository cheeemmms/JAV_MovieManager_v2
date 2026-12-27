using System.Diagnostics;
using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using jav_manager_api.Services.Toolbox;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Services;

/// <summary>
/// 片库与运行环境自动体检与自愈修复服务：
/// 聚焦排查并自动修复“找不到视频位置”、“新加视频漏扫/未入库”、“封面路径失配”、
/// “盘符变动/目录引号”、“观看进度未同步”与“孤儿元数据”等高频问题。
/// </summary>
public class LibraryDiagnosticsService(
    AppDbContext _context,
    SettingsStore _settings,
    FileScannerService _scanner,
    MovieService _movieService,
    StreamService _streamService,
    ToolboxEngine _toolboxEngine)
{
    private const int DetailLimit = 200;

    public async Task<DiagnosticsReport> CheckAsync()
    {
        var report = new DiagnosticsReport
        {
            CheckedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss"),
        };

        var rawMovieDir = await _settings.GetAsync("MovieDirectory") ?? string.Empty;
        var rawActorDir = await _settings.GetAsync("ActorPhotoDirectory") ?? string.Empty;
        var scanNoMetadata = await _settings.GetBoolAsync("ScanNoMetadataMovies", true);

        // 1) 环境与数据库完整性
        report.Environment = await CheckEnvironmentAsync(rawActorDir);

        // 2) 检查配置的影片目录
        var validDirs = new List<string>();
        var rawParts = rawMovieDir.Split('|', StringSplitOptions.RemoveEmptyEntries);
        foreach (var rawPart in rawParts)
        {
            var normalized = FileScannerService.NormalizeDirectoryPath(rawPart);
            var hasNoise = !string.Equals(rawPart, normalized, StringComparison.Ordinal);
            var item = new DirectoryCheckItem
            {
                RawPath = rawPart,
                NormalizedPath = normalized,
                HasPathNoise = hasNoise,
            };

            if (Directory.Exists(normalized))
            {
                item.Exists = true;
                try
                {
                    var probe = _scanner.BuildVideoInventory([normalized]);
                    item.Accessible = true;
                    item.VideoCount = probe.AllVideoFiles.Count;
                    validDirs.Add(normalized);
                    if (hasNoise)
                        item.Issue = "路径包含多余空格或引号（例如 Windows 复制路径自带的双引号），可自动清理。";
                }
                catch (Exception ex)
                {
                    item.Accessible = false;
                    item.Issue = $"目录无法读取：{ex.Message}";
                }
            }
            else
            {
                item.Exists = false;
                item.Accessible = false;
                var relocated = FileScannerService.TryRelocatePathAcrossDrives(normalized, expectDirectory: true);
                item.SuggestedReplacementPath = relocated;
                item.Issue = relocated != null
                    ? $"原目录不存在，但在其他盘符检测到相同目录（{relocated}），可一键自动切换。"
                    : "目录不存在或移动硬盘未挂载，请检查路径或连接存储设备。";
                if (relocated != null && !validDirs.Contains(relocated, StringComparer.OrdinalIgnoreCase))
                    validDirs.Add(relocated);
            }

            report.Directories.Add(item);
        }

        // 3) 构建磁盘真实视频索引与可扫描影片快照
        var inventory = _scanner.BuildVideoInventory(validDirs);
        var diskScan = validDirs.Count > 0
            ? _scanner.ScanFiles(string.Join("|", validDirs), -1, scanNoMetadata)
            : new ScanResult();

        var diskMovieById = diskScan.Movies
            .GroupBy(m => m.ImdbId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        // 4) 加载数据库影片并逐条核验路径/封面/NFO
        var dbMovies = await _context.Movies.AsNoTracking().ToListAsync();
        var dbMovieById = dbMovies.ToDictionary(m => m.ImdbId, StringComparer.OrdinalIgnoreCase);
        var linkedVideoPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        var brokenMovies = new List<BrokenMovieItem>();
        var brokenImages = new List<BrokenImageItem>();
        var staleNfoSamples = new List<string>();
        var staleNfoCount = 0;

        foreach (var movie in dbMovies)
        {
            var rawSegments = SplitSegments(movie.MovieLocation);
            var existingSegments = rawSegments.Where(File.Exists).ToList();
            var hasStaleSegment = rawSegments.Count == 0 || existingSegments.Count < rawSegments.Count;

            string? resolvedPrimaryVideo = existingSegments.FirstOrDefault();

            if (existingSegments.Count == 0)
            {
                var suggestedList = FindSuggestedLocations(movie, rawSegments, inventory, diskMovieById);
                var suggestedJoined = suggestedList != null && suggestedList.Count > 0
                    ? string.Join("|", suggestedList)
                    : null;

                if (suggestedList != null)
                {
                    resolvedPrimaryVideo = suggestedList[0];
                    foreach (var p in suggestedList) linkedVideoPaths.Add(p);
                }

                brokenMovies.Add(new BrokenMovieItem
                {
                    ImdbId = movie.ImdbId,
                    Title = movie.Title,
                    StoredPath = movie.MovieLocation,
                    SuggestedPath = suggestedJoined,
                    CanRelocate = suggestedJoined != null,
                });
            }
            else
            {
                foreach (var p in existingSegments) linkedVideoPaths.Add(p);
                if (hasStaleSegment)
                {
                    brokenMovies.Add(new BrokenMovieItem
                    {
                        ImdbId = movie.ImdbId,
                        Title = movie.Title,
                        StoredPath = movie.MovieLocation,
                        SuggestedPath = string.Join("|", existingSegments),
                        CanRelocate = true,
                    });
                }
            }

            // 检查磁盘是否已补充 NFO 但数据库仍标记 HasNfo=false
            if (!movie.HasNfo && diskMovieById.TryGetValue(movie.ImdbId, out var diskMatch) && diskMatch.HasNfo)
            {
                staleNfoCount++;
                if (staleNfoSamples.Count < 10) staleNfoSamples.Add($"{movie.ImdbId} {movie.Title}");
            }

            // 检查海报 / 背景图路径是否缺失或失效且磁盘可自愈
            if (!string.IsNullOrEmpty(resolvedPrimaryVideo))
            {
                var videoDir = Path.GetDirectoryName(resolvedPrimaryVideo);
                var videoStem = Path.GetFileNameWithoutExtension(resolvedPrimaryVideo);
                if (!string.IsNullOrEmpty(videoDir) && Directory.Exists(videoDir))
                {
                    var posterMissing = string.IsNullOrWhiteSpace(movie.PosterFileLocation) || !File.Exists(movie.PosterFileLocation);
                    var fanartMissing = string.IsNullOrWhiteSpace(movie.FanArtLocation) || !File.Exists(movie.FanArtLocation);

                    var canHealPoster = posterMissing &&
                        FileScannerService.ResolveCompanionImageInDir(videoDir, movie.ImdbId, videoStem, videoStem, "poster") != null;
                    var canHealFanart = fanartMissing &&
                        FileScannerService.ResolveCompanionImageInDir(videoDir, movie.ImdbId, videoStem, videoStem, "fanart") != null;

                    if (canHealPoster || canHealFanart)
                    {
                        brokenImages.Add(new BrokenImageItem
                        {
                            ImdbId = movie.ImdbId,
                            Title = movie.Title,
                            MissingPoster = canHealPoster,
                            MissingFanart = canHealFanart,
                            CanHeal = true,
                        });
                    }
                }
            }
        }

        // 5) 检测磁盘上尚未入库的新视频
        var unindexed = new List<UnindexedVideoItem>();
        foreach (var diskMovie in diskScan.Movies)
        {
            if (dbMovieById.ContainsKey(diskMovie.ImdbId)) continue;
            var segs = SplitSegments(diskMovie.MovieLocation);
            if (segs.Count == 0) continue;
            if (segs.All(linkedVideoPaths.Contains)) continue;

            unindexed.Add(new UnindexedVideoItem
            {
                ImdbId = diskMovie.ImdbId,
                FileName = Path.GetFileName(segs[0]),
                FilePath = segs[0],
                HasNfo = diskMovie.HasNfo,
            });
        }

        // 6) 检测孤儿元数据与观看进度不同步
        var orphanedActors = await _context.Actors.CountAsync(a => !a.MovieActors.Any());
        var orphanedGenres = await _context.Genres.CountAsync(g => !g.MovieGenres.Any());
        var orphanedTags = await _context.Tags.CountAsync(t => !t.MovieTags.Any());
        var orphanedMetaTotal = orphanedActors + orphanedGenres + orphanedTags;

        var progressMismatchCount = await CountProgressMismatchesAsync(dbMovies);

        // 7) 汇总诊断条目
        BuildIssuesList(
            report,
            rawMovieDir,
            brokenMovies,
            unindexed,
            staleNfoCount,
            staleNfoSamples,
            brokenImages,
            orphanedMetaTotal,
            progressMismatchCount);

        report.Summary = new DiagnosticsSummary
        {
            TotalMoviesInDb = dbMovies.Count,
            TotalVideosOnDisk = inventory.AllVideoFiles.Count,
            BrokenVideoCount = brokenMovies.Count,
            RelocatableVideoCount = brokenMovies.Count(b => b.CanRelocate),
            UnrecoverableVideoCount = brokenMovies.Count(b => !b.CanRelocate),
            UnindexedVideoCount = unindexed.Count,
            StaleNfoCount = staleNfoCount,
            BrokenImageCount = brokenImages.Count,
            OrphanedMetadataCount = orphanedMetaTotal,
            ProgressMismatchCount = progressMismatchCount,
            IssueCount = report.Issues.Count,
        };

        report.BrokenMovies = brokenMovies.Take(DetailLimit).ToList();
        report.UnindexedVideos = unindexed.Take(DetailLimit).ToList();
        report.BrokenImages = brokenImages.Take(DetailLimit).ToList();

        report.OverallStatus = report.Issues.Any(i => i.Severity == "error")
            ? "error"
            : report.Issues.Count > 0 ? "warning" : "healthy";

        return report;
    }

    public async Task<DiagnosticsRepairResult> RepairAsync(DiagnosticsRepairRequest request)
    {
        var sw = Stopwatch.StartNew();
        var result = new DiagnosticsRepairResult
        {
            RepairedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss"),
        };

        // Step 1: 修正目录配置（清理引号/空格、盘符迁移自动切换、JavSP 多目录冲突修复）
        if (request.FixDirectoryConfig)
        {
            await RepairDirectoryConfigAsync(result);
        }

        var movieDirSetting = await _settings.GetAsync("MovieDirectory") ?? string.Empty;
        var configuredDirs = FileScannerService.SplitDirectories(movieDirSetting);
        var validDirs = configuredDirs.Where(Directory.Exists).ToList();
        var allConfiguredDirsAvailable = configuredDirs.Count > 0 && validDirs.Count == configuredDirs.Count;
        var scanNoMetadata = await _settings.GetBoolAsync("ScanNoMetadataMovies", true);

        var inventory = _scanner.BuildVideoInventory(validDirs);
        var diskScan = validDirs.Count > 0
            ? _scanner.ScanFiles(string.Join("|", validDirs), -1, scanNoMetadata)
            : new ScanResult();
        var diskMovieById = diskScan.Movies
            .GroupBy(m => m.ImdbId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        // Step 2: 重新定位失效的视频路径
        var unrecoverableIds = new List<string>();
        if (request.RelocateBrokenVideos || request.RemoveUnrecoverableMovies)
        {
            var dbMovies = await _context.Movies.ToListAsync();
            foreach (var movie in dbMovies)
            {
                var rawSegments = SplitSegments(movie.MovieLocation);
                var existingSegments = rawSegments.Where(File.Exists).ToList();

                if (existingSegments.Count > 0 && existingSegments.Count == rawSegments.Count)
                    continue;

                if (existingSegments.Count > 0 && request.RelocateBrokenVideos)
                {
                    var oldLoc = movie.MovieLocation;
                    movie.MovieLocation = string.Join("|", existingSegments);
                    result.VideosRelocated++;
                    AddAction(result, "video_path", "fixed", $"清理失效分段路径：{movie.ImdbId}", $"{oldLoc} -> {movie.MovieLocation}");
                    continue;
                }

                var suggested = FindSuggestedLocations(movie, rawSegments, inventory, diskMovieById);
                if (suggested != null && suggested.Count > 0)
                {
                    if (request.RelocateBrokenVideos)
                    {
                        var oldLoc = movie.MovieLocation;
                        movie.MovieLocation = string.Join("|", suggested);
                        HealImagesForMovieEntity(movie, suggested[0]);
                        result.VideosRelocated++;
                        AddAction(result, "video_path", "fixed", $"重新定位视频：{movie.ImdbId}", $"{oldLoc} -> {movie.MovieLocation}");
                    }
                }
                else
                {
                    unrecoverableIds.Add(movie.ImdbId);
                }
            }

            if (result.VideosRelocated > 0)
                await _context.SaveChangesAsync();
        }

        // Step 3: 导入未入库的新视频 & 同步已补充的 NFO 元数据
        if ((request.ImportNewVideos || request.SyncNfoMetadata) && diskScan.Movies.Count > 0)
        {
            var existingMovies = await _context.Movies.AsNoTracking().ToListAsync();
            var existingById = existingMovies.ToDictionary(m => m.ImdbId, StringComparer.OrdinalIgnoreCase);
            var existingPaths = new HashSet<string>(
                existingMovies.SelectMany(m => SplitSegments(m.MovieLocation)),
                StringComparer.OrdinalIgnoreCase);

            var moviesToUpsert = new List<Movie>();
            foreach (var diskMovie in diskScan.Movies)
            {
                if (!existingById.TryGetValue(diskMovie.ImdbId, out var existing))
                {
                    if (!request.ImportNewVideos) continue;
                    var segs = SplitSegments(diskMovie.MovieLocation);
                    if (segs.Count > 0 && segs.All(existingPaths.Contains)) continue;
                    moviesToUpsert.Add(diskMovie);
                }
                else if (request.SyncNfoMetadata && diskMovie.HasNfo && !existing.HasNfo)
                {
                    moviesToUpsert.Add(diskMovie);
                }
            }

            if (moviesToUpsert.Count > 0)
            {
                var (added, updated) = await _movieService.InsertMoviesAsync(moviesToUpsert, scrapeActorInfo: false, forceUpdate: false);
                result.NewVideosImported += added;
                result.MetadataUpdated += updated;
                if (added > 0)
                    AddAction(result, "new_videos", "fixed", $"新视频自动入库 {added} 部",
                        string.Join("、", moviesToUpsert.Where(m => !existingById.ContainsKey(m.ImdbId)).Take(8).Select(m => m.ImdbId)));
                if (updated > 0)
                    AddAction(result, "metadata", "fixed", $"补全 NFO 元数据 {updated} 部", "已自动同步磁盘新增的 .nfo 信息");
            }
        }

        // Step 4: 修复失效或缺失的海报/背景图路径
        if (request.HealImages)
        {
            var moviesForImages = await _context.Movies.ToListAsync();
            foreach (var movie in moviesForImages)
            {
                var firstValidVideo = SplitSegments(movie.MovieLocation).FirstOrDefault(File.Exists);
                if (firstValidVideo == null) continue;
                if (HealImagesForMovieEntity(movie, firstValidVideo))
                    result.ImagesHealed++;
            }
            if (result.ImagesHealed > 0)
            {
                await _context.SaveChangesAsync();
                AddAction(result, "images", "fixed", $"自愈封面/背景图路径 {result.ImagesHealed} 部", "已自动匹配影片目录内的 poster/fanart 图片并回写数据库");
            }
        }

        // Step 5: 同步观看进度 & 清理孤儿元数据
        if (request.CleanOrphanMetadata)
        {
            var synced = await SyncMovieProgressFromHistoryAsync();
            if (synced > 0)
            {
                result.ProgressSynced = synced;
                AddAction(result, "progress", "fixed", $"同步观看进度 {synced} 部", "已从播放历史恢复缺失的续播进度百分比");
            }

            var (a, g, t) = await _movieService.CleanupOrphanedEntitiesAsync();
            var removedMeta = a + g + t;
            if (removedMeta > 0)
            {
                result.OrphanEntitiesRemoved = removedMeta;
                AddAction(result, "orphans", "fixed", $"清理孤儿元数据 {removedMeta} 项", $"清理演员 {a}、类型 {g}、标签 {t}");
            }
        }

        // Step 6: 仅在用户显式勾选且所有配置目录正常挂载时，清理无法找回的失效记录
        if (request.RemoveUnrecoverableMovies && unrecoverableIds.Count > 0)
        {
            if (allConfiguredDirsAvailable && !diskScan.HadFatalError)
            {
                var toRemove = await _context.Movies
                    .Where(m => unrecoverableIds.Contains(m.ImdbId))
                    .ToListAsync();
                if (toRemove.Count > 0)
                {
                    _context.Movies.RemoveRange(toRemove);
                    await _context.SaveChangesAsync();
                    await _movieService.CleanupOrphanedEntitiesAsync();
                    result.UnrecoverableMoviesRemoved = toRemove.Count;
                    AddAction(result, "cleanup", "fixed", $"清理永久失效记录 {toRemove.Count} 部", "已移除磁盘不存在且无法找回的记录（观影片单快照已保留）");
                }
            }
            else
            {
                AddAction(result, "cleanup", "skipped", "跳过清理失效记录", "存在未挂载或异常目录，为防误删暂不清理失效影片记录");
            }
        }

        result.TotalFixed = result.DirectoryConfigFixed
            + result.VideosRelocated
            + result.NewVideosImported
            + result.MetadataUpdated
            + result.ImagesHealed
            + result.OrphanEntitiesRemoved
            + result.ProgressSynced
            + result.UnrecoverableMoviesRemoved;

        result.AfterReport = await CheckAsync();
        sw.Stop();
        result.DurationMs = sw.ElapsedMilliseconds;
        Log.Information("Diagnostics repair completed in {ElapsedMs}ms, totalFixed={TotalFixed}", result.DurationMs, result.TotalFixed);
        return result;
    }

    public async Task<SingleMovieRepairResult> RepairSingleMovieAsync(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null)
        {
            return new SingleMovieRepairResult
            {
                Fixed = false,
                ImdbId = imdbId,
                Message = "数据库中未找到该影片记录。",
            };
        }

        var (resolvedPath, healed) = await _streamService.ResolveAndHealVideoPathAsync(imdbId);
        var updatedImage = false;
        if (!string.IsNullOrEmpty(resolvedPath))
        {
            // 重新加载被 StreamService 修改过的实体，并检查封面图片
            await _context.Entry(movie).ReloadAsync();
            updatedImage = HealImagesForMovieEntity(movie, resolvedPath);
            if (updatedImage)
                await _context.SaveChangesAsync();

            return new SingleMovieRepairResult
            {
                Fixed = true,
                ImdbId = movie.ImdbId,
                MovieLocation = movie.MovieLocation,
                PosterFileLocation = movie.PosterFileLocation,
                FanArtLocation = movie.FanArtLocation,
                Message = healed
                    ? $"已成功重新定位视频文件：{resolvedPath}"
                    : (updatedImage ? "视频文件正常，并已自动补齐封面路径。" : $"视频文件存在且正常：{resolvedPath}"),
            };
        }

        return new SingleMovieRepairResult
        {
            Fixed = false,
            ImdbId = movie.ImdbId,
            MovieLocation = movie.MovieLocation,
            PosterFileLocation = movie.PosterFileLocation,
            FanArtLocation = movie.FanArtLocation,
            Message = "在当前影片目录及其他盘符中均未找到该视频文件，请确认移动硬盘已连接或在设置中检查影片目录。",
        };
    }

    private async Task<EnvironmentHealth> CheckEnvironmentAsync(string rawActorDir)
    {
        var env = new EnvironmentHealth();

        try
        {
            var conn = _context.Database.GetDbConnection();
            var wasClosed = conn.State == System.Data.ConnectionState.Closed;
            if (wasClosed) await conn.OpenAsync();
            try
            {
                using var cmd = conn.CreateCommand();
                cmd.CommandText = "PRAGMA quick_check;";
                var res = (await cmd.ExecuteScalarAsync())?.ToString() ?? "unknown";
                env.DatabaseIntegrity = res;
                env.DatabaseOk = string.Equals(res, "ok", StringComparison.OrdinalIgnoreCase);
            }
            finally
            {
                if (wasClosed) await conn.CloseAsync();
            }
        }
        catch (Exception ex)
        {
            env.DatabaseOk = false;
            env.DatabaseIntegrity = ex.Message;
        }

        var ffmpeg = FfmpegRunner.FindFfmpeg();
        env.FfmpegAvailable = !string.IsNullOrEmpty(ffmpeg);
        env.FfmpegPath = ffmpeg;
        env.PythonRuntimeAvailable = File.Exists(_toolboxEngine.PythonPath) && File.Exists(_toolboxEngine.EngineScript);

        var cleanActorDir = FileScannerService.NormalizeDirectoryPath(rawActorDir);
        env.ActorPhotoDirectoryConfigured = !string.IsNullOrWhiteSpace(cleanActorDir);
        env.ActorPhotoDirectoryExists = env.ActorPhotoDirectoryConfigured && Directory.Exists(cleanActorDir);

        var javsp = await ToolboxSettingsHelper.LoadJavspAsync(_settings);
        var rawLib = javsp.LibraryDirectory ?? string.Empty;
        if (string.IsNullOrWhiteSpace(rawLib))
        {
            env.JavspLibraryDirValid = true;
        }
        else if (rawLib.Contains('|'))
        {
            env.JavspLibraryDirValid = false;
            env.JavspLibraryIssue = "JavSP 落盘目录包含多个 | 分隔路径，刮削后移动文件会失败，可自动修正为首个有效目录。";
        }
        else
        {
            var cleanLib = FileScannerService.NormalizeDirectoryPath(rawLib);
            if (!string.Equals(rawLib, cleanLib, StringComparison.Ordinal))
            {
                env.JavspLibraryDirValid = false;
                env.JavspLibraryIssue = "JavSP 落盘目录包含多余引号或空格，可自动清理。";
            }
            else if (!Directory.Exists(cleanLib))
            {
                env.JavspLibraryDirValid = false;
                env.JavspLibraryIssue = $"JavSP 落盘目录不存在：{cleanLib}";
            }
            else
            {
                env.JavspLibraryDirValid = true;
            }
        }

        return env;
    }

    private async Task RepairDirectoryConfigAsync(DiagnosticsRepairResult result)
    {
        var rawMovieDir = await _settings.GetAsync("MovieDirectory") ?? string.Empty;
        var rawParts = rawMovieDir.Split('|', StringSplitOptions.RemoveEmptyEntries);
        var repairedParts = new List<string>();
        var changed = false;

        foreach (var rawPart in rawParts)
        {
            var normalized = FileScannerService.NormalizeDirectoryPath(rawPart);
            if (!string.Equals(rawPart, normalized, StringComparison.Ordinal))
                changed = true;

            if (!Directory.Exists(normalized))
            {
                var relocated = FileScannerService.TryRelocatePathAcrossDrives(normalized, expectDirectory: true);
                if (relocated != null)
                {
                    AddAction(result, "directory", "fixed", "自动修复盘符变更", $"{normalized} -> {relocated}");
                    normalized = relocated;
                    changed = true;
                }
            }

            if (!string.IsNullOrWhiteSpace(normalized) &&
                !repairedParts.Contains(normalized, StringComparer.OrdinalIgnoreCase))
            {
                repairedParts.Add(normalized);
            }
        }

        var updatedSettings = new Dictionary<string, string>();
        var finalMovieDir = string.Join("|", repairedParts);
        if (changed && !string.Equals(rawMovieDir, finalMovieDir, StringComparison.Ordinal))
        {
            updatedSettings["MovieDirectory"] = finalMovieDir;
            result.DirectoryConfigFixed++;
            AddAction(result, "directory", "fixed", "规范化影片目录配置", finalMovieDir);
        }

        var rawActorDir = await _settings.GetAsync("ActorPhotoDirectory") ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(rawActorDir))
        {
            var normActor = FileScannerService.NormalizeDirectoryPath(rawActorDir);
            if (!Directory.Exists(normActor))
            {
                var relocatedActor = FileScannerService.TryRelocatePathAcrossDrives(normActor, expectDirectory: true);
                if (relocatedActor != null) normActor = relocatedActor;
            }
            if (!string.Equals(rawActorDir, normActor, StringComparison.Ordinal))
            {
                updatedSettings["ActorPhotoDirectory"] = normActor;
                result.DirectoryConfigFixed++;
                AddAction(result, "directory", "fixed", "修正演员照片目录路径", $"{rawActorDir} -> {normActor}");
            }
        }

        if (updatedSettings.Count > 0)
            await _settings.SetManyAsync(updatedSettings);

        // 修复 JavSP 落盘目录中的多目录 | 或引号
        var javsp = await ToolboxSettingsHelper.LoadJavspAsync(_settings);
        var libDirs = FileScannerService.SplitDirectories(javsp.LibraryDirectory);
        var firstValidLib = libDirs.FirstOrDefault(Directory.Exists) ?? libDirs.FirstOrDefault() ?? string.Empty;
        if (!string.Equals(javsp.LibraryDirectory, firstValidLib, StringComparison.Ordinal))
        {
            var oldLib = javsp.LibraryDirectory;
            javsp.LibraryDirectory = firstValidLib;
            await ToolboxSettingsHelper.SaveJavspAsync(_settings, javsp);
            result.DirectoryConfigFixed++;
            AddAction(result, "directory", "fixed", "修正 JavSP 落盘目录", $"{oldLib} -> {firstValidLib}");
        }
    }

    private static List<string>? FindSuggestedLocations(
        Movie movie,
        List<string> rawSegments,
        FileScannerService.VideoInventory inventory,
        Dictionary<string, Movie> diskMovieById)
    {
        // 1) 跨盘符同路径快速匹配
        var crossDrive = rawSegments
            .Select(s => FileScannerService.TryRelocatePathAcrossDrives(s, expectDirectory: false))
            .Where(s => !string.IsNullOrEmpty(s))
            .Select(s => s!)
            .ToList();
        if (crossDrive.Count > 0) return crossDrive;

        // 2) 全盘扫描结果按 ImdbId 命中
        if (diskMovieById.TryGetValue(movie.ImdbId, out var diskMovie))
        {
            var segs = SplitSegments(diskMovie.MovieLocation).Where(File.Exists).ToList();
            if (segs.Count > 0) return segs;
        }

        // 3) 视频索引按番号 / LOCAL ID / 文件名匹配
        return StreamService.MatchVideoInInventory(movie, rawSegments, inventory);
    }

    private static bool HealImagesForMovieEntity(Movie movie, string validVideoPath)
    {
        var dir = Path.GetDirectoryName(validVideoPath);
        var stem = Path.GetFileNameWithoutExtension(validVideoPath);
        if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return false;

        var changed = false;
        if (string.IsNullOrWhiteSpace(movie.PosterFileLocation) || !File.Exists(movie.PosterFileLocation))
        {
            var poster = FileScannerService.ResolveCompanionImageInDir(dir, movie.ImdbId, stem, stem, "poster");
            if (!string.IsNullOrEmpty(poster))
            {
                movie.PosterFileLocation = poster;
                changed = true;
            }
        }
        if (string.IsNullOrWhiteSpace(movie.FanArtLocation) || !File.Exists(movie.FanArtLocation))
        {
            var fanart = FileScannerService.ResolveCompanionImageInDir(dir, movie.ImdbId, stem, stem, "fanart");
            if (!string.IsNullOrEmpty(fanart))
            {
                movie.FanArtLocation = fanart;
                changed = true;
            }
        }
        return changed;
    }

    private async Task<int> CountProgressMismatchesAsync(List<Movie> dbMovies)
    {
        var zeroProgressIds = dbMovies.Where(m => m.Progress <= 0).Select(m => m.ImdbId).ToHashSet(StringComparer.Ordinal);
        if (zeroProgressIds.Count == 0) return 0;

        var positiveHistoryMovieIds = await _context.PlaybackHistories
            .AsNoTracking()
            .Where(h => h.Percentage > 1)
            .Select(h => h.MovieId)
            .Distinct()
            .ToListAsync();

        return positiveHistoryMovieIds.Count(zeroProgressIds.Contains);
    }

    private async Task<int> SyncMovieProgressFromHistoryAsync()
    {
        var zeroMovies = await _context.Movies.Where(m => m.Progress <= 0).ToListAsync();
        if (zeroMovies.Count == 0) return 0;

        var ids = zeroMovies.Select(m => m.ImdbId).ToList();
        var latestHistories = (await _context.PlaybackHistories
            .AsNoTracking()
            .Where(h => ids.Contains(h.MovieId) && h.Percentage > 1)
            .OrderByDescending(h => h.StartedAt)
            .ToListAsync())
            .GroupBy(h => h.MovieId)
            .ToDictionary(g => g.Key, g => g.First().Percentage);

        var count = 0;
        foreach (var movie in zeroMovies)
        {
            if (latestHistories.TryGetValue(movie.ImdbId, out var pct))
            {
                movie.Progress = pct;
                count++;
            }
        }
        if (count > 0) await _context.SaveChangesAsync();
        return count;
    }

    private static void BuildIssuesList(
        DiagnosticsReport report,
        string rawMovieDir,
        List<BrokenMovieItem> brokenMovies,
        List<UnindexedVideoItem> unindexed,
        int staleNfoCount,
        List<string> staleNfoSamples,
        List<BrokenImageItem> brokenImages,
        int orphanedMetaTotal,
        int progressMismatchCount)
    {
        if (!report.Environment.DatabaseOk)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "db_integrity",
                Category = "environment",
                Severity = "error",
                Title = "SQLite 数据库完整性检查异常",
                Description = $"检查返回：{report.Environment.DatabaseIntegrity}",
                Count = 1,
                AutoFixable = false,
            });
        }

        if (string.IsNullOrWhiteSpace(rawMovieDir))
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "movie_dir_empty",
                Category = "directory",
                Severity = "error",
                Title = "尚未配置影片目录",
                Description = "请前往「设置」页填写存放视频的根目录路径后再进行扫描或检修。",
                Count = 1,
                AutoFixable = false,
            });
        }
        else
        {
            var noiseDirs = report.Directories.Where(d => d.HasPathNoise).ToList();
            if (noiseDirs.Count > 0)
            {
                report.Issues.Add(new DiagnosticIssue
                {
                    Id = "dir_path_noise",
                    Category = "directory",
                    Severity = "warning",
                    Title = "影片目录路径包含多余引号或空格",
                    Description = "Windows 复制路径自带的双引号会导致扫描找不到目录，点击修复可自动清理。",
                    Count = noiseDirs.Count,
                    AutoFixable = true,
                    Samples = noiseDirs.Select(d => d.RawPath).Take(5).ToList(),
                });
            }

            var missingRelocatable = report.Directories.Where(d => !d.Exists && d.SuggestedReplacementPath != null).ToList();
            if (missingRelocatable.Count > 0)
            {
                report.Issues.Add(new DiagnosticIssue
                {
                    Id = "dir_drive_changed",
                    Category = "directory",
                    Severity = "error",
                    Title = "影片目录盘符发生变动",
                    Description = "原配置目录不存在，但已在其他盘符探测到同名片库目录，点击修复可自动切换并更新视频路径。",
                    Count = missingRelocatable.Count,
                    AutoFixable = true,
                    Samples = missingRelocatable.Select(d => $"{d.NormalizedPath} -> {d.SuggestedReplacementPath}").Take(5).ToList(),
                });
            }

            var missingHard = report.Directories.Where(d => !d.Exists && d.SuggestedReplacementPath == null).ToList();
            if (missingHard.Count > 0)
            {
                report.Issues.Add(new DiagnosticIssue
                {
                    Id = "dir_missing",
                    Category = "directory",
                    Severity = "error",
                    Title = "部分影片目录不存在或未挂载",
                    Description = "请检查移动硬盘是否已连接，或在设置页更正影片目录路径。",
                    Count = missingHard.Count,
                    AutoFixable = false,
                    Samples = missingHard.Select(d => d.NormalizedPath).Take(5).ToList(),
                });
            }
        }

        var relocatable = brokenMovies.Where(b => b.CanRelocate).ToList();
        if (relocatable.Count > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "broken_videos_relocatable",
                Category = "video_path",
                Severity = "error",
                Title = "视频文件位置已失效（但已找到新路径）",
                Description = "这些影片在数据库中记录的路径已失效（被移动/重命名/更换盘符），已自动定位到真实文件，点击修复即可恢复播放与打开文件夹。",
                Count = relocatable.Count,
                AutoFixable = true,
                Samples = relocatable.Take(5).Select(b => $"{b.ImdbId}: {b.SuggestedPath}").ToList(),
            });
        }

        var unrecoverable = brokenMovies.Where(b => !b.CanRelocate).ToList();
        if (unrecoverable.Count > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "broken_videos_missing",
                Category = "video_path",
                Severity = "error",
                Title = "视频文件在磁盘上彻底失联",
                Description = "数据库中存在记录，但在当前影片目录与其他盘符均未找到对应视频文件。若确认文件已删除，可在下方勾选清理。",
                Count = unrecoverable.Count,
                AutoFixable = false,
                Samples = unrecoverable.Take(5).Select(b => $"{b.ImdbId}: {b.StoredPath}").ToList(),
            });
        }

        if (unindexed.Count > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "unindexed_videos",
                Category = "new_videos",
                Severity = "warning",
                Title = "发现未入库的新视频",
                Description = "影片目录中存在尚未出现在网页片库中的新视频（含无 NFO / 小写文件名 / 新扩展名 / 本地命名视频），点击修复可一键导入。",
                Count = unindexed.Count,
                AutoFixable = true,
                Samples = unindexed.Take(5).Select(u => $"{u.ImdbId} ({u.FileName})").ToList(),
            });
        }

        if (staleNfoCount > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "stale_nfo",
                Category = "metadata",
                Severity = "warning",
                Title = "发现已补充但未同步的 NFO 元数据",
                Description = "部分影片此前按无 NFO 入库，当前磁盘已存在 .nfo 文件，点击修复可补全演员、简介与分类信息。",
                Count = staleNfoCount,
                AutoFixable = true,
                Samples = staleNfoSamples.Take(5).ToList(),
            });
        }

        if (brokenImages.Count > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "broken_images",
                Category = "images",
                Severity = "warning",
                Title = "影片海报或背景图路径失配",
                Description = "数据库记录的图片路径为空或已失效，但影片目录内存在对应封面图，点击修复可批量自愈。",
                Count = brokenImages.Count,
                AutoFixable = true,
                Samples = brokenImages.Take(5).Select(i => $"{i.ImdbId} {i.Title}").ToList(),
            });
        }

        if (!report.Environment.JavspLibraryDirValid && !string.IsNullOrEmpty(report.Environment.JavspLibraryIssue))
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "javsp_lib_dir",
                Category = "directory",
                Severity = "warning",
                Title = "JavSP 落盘目录配置异常",
                Description = report.Environment.JavspLibraryIssue,
                Count = 1,
                AutoFixable = true,
            });
        }

        if (progressMismatchCount > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "progress_mismatch",
                Category = "progress",
                Severity = "info",
                Title = "影片续播进度与播放历史不同步",
                Description = "检测到部分已观看影片的续播进度为 0%，点击修复可从历史记录恢复。",
                Count = progressMismatchCount,
                AutoFixable = true,
            });
        }

        if (orphanedMetaTotal > 0)
        {
            report.Issues.Add(new DiagnosticIssue
            {
                Id = "orphaned_meta",
                Category = "orphans",
                Severity = "info",
                Title = "存在无关联影片的孤儿演员/标签",
                Description = "清理后可保持筛选面板与演员列表整洁。",
                Count = orphanedMetaTotal,
                AutoFixable = true,
            });
        }
    }

    private static List<string> SplitSegments(string? movieLocation) =>
        (movieLocation ?? string.Empty)
            .Split('|', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim().Trim('"', '\''))
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .ToList();

    private static void AddAction(DiagnosticsRepairResult result, string category, string status, string title, string detail)
    {
        if (result.Actions.Count >= 100) return;
        result.Actions.Add(new RepairActionLog
        {
            Category = category,
            Status = status,
            Title = title,
            Detail = detail,
        });
    }
}
