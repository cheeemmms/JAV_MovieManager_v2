using jav_manager_api.Data;
using jav_manager_api.Models;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Services;

public class StreamService(
    AppDbContext _context,
    PreviewThumbnailService _previewService,
    SettingsStore _settings,
    FileScannerService _scanner)
{
    public async Task<StreamInfo?> GetStreamInfoAsync(string imdbId)
    {
        var (filePath, healed) = await ResolveAndHealVideoPathAsync(imdbId);
        if (filePath == null) return null;

        return new StreamInfo
        {
            ImdbId = imdbId,
            FilePath = filePath,
            FileName = Path.GetFileName(filePath),
            FileSize = new FileInfo(filePath).Length,
            Healed = healed,
        };
    }

    public string? GetMovieFilePath(string imdbId)
    {
        var (path, _) = ResolveAndHealVideoPathAsync(imdbId).GetAwaiter().GetResult();
        return path;
    }

    /// <summary>
    /// 解析影片真实视频路径；若数据库记录路径失效（如文件被移动、改名、盘符变化），
    /// 自动尝试跨盘符及在影片目录中按番号/文件名重新定位，并回写数据库自愈。
    /// </summary>
    public async Task<(string? FilePath, bool Healed)> ResolveAndHealVideoPathAsync(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null) return (null, false);

        var rawSegments = movie.MovieLocation
            .Split('|', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim().Trim('"', '\''))
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .ToList();

        // 1) 检查现有分段中是否存在有效文件
        var existingSegments = rawSegments.Where(File.Exists).ToList();
        if (existingSegments.Count > 0)
        {
            if (existingSegments.Count != rawSegments.Count ||
                !string.Equals(movie.MovieLocation, string.Join("|", existingSegments), StringComparison.Ordinal))
            {
                movie.MovieLocation = string.Join("|", existingSegments);
                await _context.SaveChangesAsync();
                Log.Information("Cleaned stale path segments for {ImdbId} -> {Path}", imdbId, movie.MovieLocation);
                return (existingSegments[0], true);
            }
            return (existingSegments[0], false);
        }

        // 2) 跨盘符同路径快速探测（常见于移动硬盘重新挂载后盘符变动）
        var relocated = new List<string>();
        foreach (var seg in rawSegments)
        {
            var found = FileScannerService.TryRelocatePathAcrossDrives(seg, expectDirectory: false);
            if (found != null) relocated.Add(found);
        }
        if (relocated.Count > 0)
        {
            await ApplyHealedLocationAsync(movie, relocated);
            return (relocated[0], true);
        }

        // 3) 在已配置的影片目录（以及跨盘符候补目录）中按番号或文件名检索
        var movieDirSetting = await _settings.GetAsync("MovieDirectory");
        var searchDirs = ResolveSearchableDirectories(movieDirSetting);
        if (searchDirs.Count == 0) return (null, false);

        var inventory = _scanner.BuildVideoInventory(searchDirs);
        var matched = MatchVideoInInventory(movie, rawSegments, inventory);
        if (matched != null && matched.Count > 0)
        {
            await ApplyHealedLocationAsync(movie, matched);
            return (matched[0], true);
        }

        return (null, false);
    }

    public static List<string> ResolveSearchableDirectories(string? movieDirectorySetting)
    {
        var result = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var dir in FileScannerService.SplitDirectories(movieDirectorySetting))
        {
            if (Directory.Exists(dir))
            {
                if (seen.Add(dir)) result.Add(dir);
            }
            else
            {
                var relocatedDir = FileScannerService.TryRelocatePathAcrossDrives(dir, expectDirectory: true);
                if (relocatedDir != null && seen.Add(relocatedDir))
                    result.Add(relocatedDir);
            }
        }
        return result;
    }

    public static List<string>? MatchVideoInInventory(
        Movie movie,
        List<string> rawSegments,
        FileScannerService.VideoInventory inventory)
    {
        // a) 按番号精确命中
        if (inventory.ByImdbId.TryGetValue(movie.ImdbId, out var byId) && byId.Count > 0)
            return byId;

        // b) 按 LOCAL- 哈希 ID 命中无番号本地视频
        if (movie.ImdbId.StartsWith("LOCAL-", StringComparison.OrdinalIgnoreCase))
        {
            var localMatches = inventory.UncodedVideoFiles
                .Where(f => string.Equals(FileScannerService.BuildLocalOrphanId(f), movie.ImdbId, StringComparison.OrdinalIgnoreCase))
                .ToList();
            if (localMatches.Count > 0) return localMatches;
        }

        // c) 按原文件名匹配（若存在同名文件，优先路径末尾相似度最高的）
        var matchedByName = new List<string>();
        foreach (var seg in rawSegments)
        {
            var fileName = Path.GetFileName(seg);
            if (string.IsNullOrWhiteSpace(fileName)) continue;
            if (!inventory.ByFileName.TryGetValue(fileName, out var candidates) || candidates.Count == 0)
                continue;

            if (candidates.Count == 1)
            {
                matchedByName.Add(candidates[0]);
            }
            else
            {
                var parentName = Path.GetFileName(Path.GetDirectoryName(seg) ?? string.Empty);
                var best = candidates.FirstOrDefault(c =>
                    !string.IsNullOrEmpty(parentName) &&
                    string.Equals(Path.GetFileName(Path.GetDirectoryName(c) ?? string.Empty), parentName, StringComparison.OrdinalIgnoreCase))
                    ?? candidates[0];
                matchedByName.Add(best);
            }
        }
        return matchedByName.Count > 0 ? matchedByName.Distinct(StringComparer.OrdinalIgnoreCase).ToList() : null;
    }

    private async Task ApplyHealedLocationAsync(Movie movie, List<string> newLocations)
    {
        movie.MovieLocation = string.Join("|", newLocations);
        var videoDir = Path.GetDirectoryName(newLocations[0]);
        var videoStem = Path.GetFileNameWithoutExtension(newLocations[0]);
        if (!string.IsNullOrEmpty(videoDir))
        {
            if (string.IsNullOrEmpty(movie.PosterFileLocation) || !File.Exists(movie.PosterFileLocation))
            {
                var poster = FileScannerService.ResolveCompanionImageInDir(videoDir, movie.ImdbId, videoStem, videoStem, "poster");
                if (!string.IsNullOrEmpty(poster)) movie.PosterFileLocation = poster;
            }
            if (string.IsNullOrEmpty(movie.FanArtLocation) || !File.Exists(movie.FanArtLocation))
            {
                var fanart = FileScannerService.ResolveCompanionImageInDir(videoDir, movie.ImdbId, videoStem, videoStem, "fanart");
                if (!string.IsNullOrEmpty(fanart)) movie.FanArtLocation = fanart;
            }
        }
        await _context.SaveChangesAsync();
        Log.Information("Self-healed MovieLocation for {ImdbId} -> {Path}", movie.ImdbId, movie.MovieLocation);
    }

    public (byte[] Content, string Extension)? GetSubtitleContent(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        if (filePath == null) return null;

        var directory = Path.GetDirectoryName(filePath);
        if (directory == null) return null;

        var movieFileName = Path.GetFileNameWithoutExtension(filePath);
        foreach (var ext in new[] { ".vtt", ".srt", ".ass" })
        {
            var subtitlePath = Path.Combine(directory, movieFileName + ext);
            if (!File.Exists(subtitlePath)) continue;

            var rawBytes = File.ReadAllBytes(subtitlePath);
            var encoding = SubtitleConverter.DetectEncoding(rawBytes);
            var text = encoding != null && encoding != System.Text.Encoding.UTF8
                ? System.Text.Encoding.UTF8.GetString(System.Text.Encoding.Convert(encoding, System.Text.Encoding.UTF8, rawBytes))
                : System.Text.Encoding.UTF8.GetString(rawBytes);

            if (ext == ".srt") text = SubtitleConverter.ConvertSrtToVtt(text);
            else if (ext == ".ass") text = SubtitleConverter.ConvertAssToVtt(text);

            return (System.Text.Encoding.UTF8.GetBytes(text), ".vtt");
        }

        return null;
    }

    public string? GetPreviewVttPath(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetPreviewVttPath(filePath, imdbId);
    }

    public string? GetPreviewSpritePath(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetSpritePath(filePath, imdbId);
    }

    public (int Count, int Width, int Height, int Column)? GetPreviewInfo(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetPreviewInfo(filePath, imdbId);
    }

    public async Task<bool> IsPreviewGenerationEnabledAsync()
    {
        return await _settings.GetAsync("PreviewGenerationEnabled") != "false";
    }

    public PreviewThumbnailService.PreviewProgress? GetPreviewProgress(string imdbId)
    {
        return _previewService.GetProgress(imdbId);
    }
}

public class StreamInfo
{
    public string ImdbId { get; set; } = string.Empty;
    public string FilePath { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public bool Healed { get; set; }
}
