using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Serilog;

namespace jav_manager_api.Services;

public class FileScannerService(XmlProcessor _xmlProcessor)
{
    public static readonly string[] MovieExtensions =
    [
        ".mp4", ".mkv", ".avi", ".wmv", ".mov", ".m4v", ".ts", ".webm", ".flv", ".mpg", ".mpeg", ".rmvb"
    ];

    public static readonly string[] ImageExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];

    private static readonly EnumerationOptions SafeRecurseOptions = new()
    {
        RecurseSubdirectories = true,
        IgnoreInaccessible = true,
        AttributesToSkip = FileAttributes.System,
    };

    private static readonly Regex StrictImdbRegex = new(@"^[A-Z]{2,6}-\d{2,6}$", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex Fc2PpvRegex = new(@"FC2[-_\s]?PPV[-_\s]?(\d{4,})", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex Fc2ShortRegex = new(@"FC2[-_\s]?(\d{4,})", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex NumericPrefixRegex = new(@"(?<![A-Za-z0-9])(\d{3,4}[A-Za-z]{2,5})[-_\s]?(\d{2,5})(?![0-9])", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex AlphaNumPrefixRegex = new(@"(?<![A-Za-z0-9])([A-Za-z]\d[A-Za-z]{2,4}|[A-Za-z]\d{2})[-_](\d{2,5})(?![0-9])", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex StandardImdbRegex = new(@"(?<![A-Za-z])([A-Za-z]{2,6})[-_](\d{2,6})(?![0-9])", RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly HashSet<string> NonCodePrefixes = new(StringComparer.OrdinalIgnoreCase)
    {
        "CD", "PART", "DISC", "DISK", "VOL", "EP", "HD", "FHD", "UHD", "FPS", "WEB", "BD", "DVD", "CH", "SUB", "RAW", "MP", "AVC", "HEVC", "H264", "H265", "X264", "X265"
    };

    private static readonly HashSet<string> GenericVideoStems = new(StringComparer.OrdinalIgnoreCase)
    {
        "video", "movie", "clip", "film", "main", "part1", "part2", "1", "2", "01", "02"
    };

    private static readonly Regex TrailerSampleRegex = new(@"(^|[-_.\s\[\(])(trailer|sample|preview|teaser)($|[-_.\s\]\)])", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex CjkRegex = new(@"[\p{IsHiragana}\p{IsKatakana}\p{IsCJKUnifiedIdeographs}\p{IsCJKUnifiedIdeographsExtensionA}]", RegexOptions.Compiled);
    private static readonly Regex TitleEdgeTrimRegex = new(@"^[\s._\-+@~\[\]()（）]+|[\s._\-+@~\[\]()（）]+$", RegexOptions.Compiled);
    private static readonly Regex EncodingTagRegex = new(
        @"[\s._\-]*\b(H\s?\d{3}|HEVC|x26[45]|AVC|4K|1080[Pp]|720[Pp]|480[Pp]|60FPS|WEB-?DL|MP4|MKV|AVI|WMV|MOV|M4V|WEBM)\b\s*$",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    public sealed class VideoInventory
    {
        public Dictionary<string, List<string>> ByImdbId { get; } = new(StringComparer.OrdinalIgnoreCase);
        public Dictionary<string, List<string>> ByDirectory { get; } = new(StringComparer.OrdinalIgnoreCase);
        public Dictionary<string, List<string>> ByFileName { get; } = new(StringComparer.OrdinalIgnoreCase);
        public List<string> AllVideoFiles { get; } = new();
        public List<string> UncodedVideoFiles { get; } = new();
    }

    public static List<string> SplitDirectories(string? rootDirectory)
    {
        if (string.IsNullOrWhiteSpace(rootDirectory)) return new List<string>();
        var list = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in rootDirectory.Split('|', StringSplitOptions.RemoveEmptyEntries))
        {
            var cleaned = NormalizeDirectoryPath(raw);
            if (!string.IsNullOrWhiteSpace(cleaned) && seen.Add(cleaned))
                list.Add(cleaned);
        }
        return list;
    }

    public static string NormalizeDirectoryPath(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var s = raw.Trim().Trim('"', '\'').Trim();
        if (s.Length > 3)
            s = s.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        return s;
    }

    public static bool IsVideoFile(string path) =>
        MovieExtensions.Any(ext => path.EndsWith(ext, StringComparison.OrdinalIgnoreCase));

    public static string? TryRelocatePathAcrossDrives(string? originalPath, bool expectDirectory)
    {
        if (string.IsNullOrWhiteSpace(originalPath)) return null;
        var cleaned = originalPath.Trim().Trim('"', '\'');
        if (cleaned.Length < 3 || cleaned[1] != ':' || (cleaned[2] != '\\' && cleaned[2] != '/'))
            return null;

        var originalDrive = char.ToUpperInvariant(cleaned[0]);
        var remainder = cleaned[2..];
        try
        {
            foreach (var drive in DriveInfo.GetDrives())
            {
                try
                {
                    if (!drive.IsReady) continue;
                    var letter = char.ToUpperInvariant(drive.Name[0]);
                    if (letter == originalDrive) continue;
                    var candidate = $"{letter}:{remainder}";
                    if (expectDirectory ? Directory.Exists(candidate) : File.Exists(candidate))
                        return candidate;
                }
                catch
                {
                    // skip inaccessible drives
                }
            }
        }
        catch
        {
            // ignore drive enumeration failures
        }
        return null;
    }

    public ScanResult ScanFiles(string rootDirectory, int dateRange = -1, bool includeNoMetadata = true)
    {
        var result = new ScanResult();
        var dirs = SplitDirectories(rootDirectory);
        if (dirs.Count == 0)
        {
            result.Warnings.Add("未配置有效的影片目录路径。");
            return result;
        }

        foreach (var dir in dirs)
        {
            if (Directory.Exists(dir))
            {
                result.ValidDirectories.Add(dir);
            }
            else
            {
                result.MissingDirectories.Add(dir);
                var relocated = TryRelocatePathAcrossDrives(dir, expectDirectory: true);
                result.Warnings.Add(relocated != null
                    ? $"目录不存在：{dir}（在其他盘符发现同名目录：{relocated}，可使用自动检修切换）"
                    : $"目录不存在或未挂载：{dir}");
            }
        }

        if (result.ValidDirectories.Count == 0)
        {
            result.HadFatalError = true;
            return result;
        }

        try
        {
            var inventory = BuildVideoInventory(result.ValidDirectories, result.Warnings);
            result.DiscoveredVideoFiles = inventory.AllVideoFiles.Count;

            var allNfos = new List<string>();
            foreach (var dir in result.ValidDirectories)
            {
                try
                {
                    allNfos.AddRange(Directory.EnumerateFiles(dir, "*.nfo", SafeRecurseOptions)
                        .Where(IsNotPreviewFile));
                }
                catch (Exception ex)
                {
                    result.HadFatalError = true;
                    result.Warnings.Add($"遍历目录 NFO 失败（{dir}）：{ex.Message}");
                    Log.Error(ex, "Error enumerating NFO files in {Dir}", dir);
                }
            }

            var cutoff = dateRange == -1 ? DateTime.MinValue : DateTime.Now.AddDays(-dateRange);
            var claimedVideoPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            var processedMovies = ProcessNfos(allNfos, inventory, cutoff, dateRange != -1, result, claimedVideoPaths);
            result.Movies.AddRange(processedMovies);

            if (includeNoMetadata)
            {
                var orphans = ProcessOrphanVideos(inventory, result.AllImdbIds, claimedVideoPaths, cutoff, dateRange != -1);
                result.Movies.AddRange(orphans);
            }

            // 保护：所有仍存在于磁盘的视频番号都加入 AllImdbIds，避免被清理逻辑误删
            var allIdSet = new HashSet<string>(result.AllImdbIds, StringComparer.OrdinalIgnoreCase);
            foreach (var key in inventory.ByImdbId.Keys)
            {
                if (allIdSet.Add(key))
                    result.AllImdbIds.Add(key);
            }
            foreach (var m in result.Movies)
            {
                if (allIdSet.Add(m.ImdbId))
                    result.AllImdbIds.Add(m.ImdbId);
            }
        }
        catch (Exception ex)
        {
            result.HadFatalError = true;
            result.Warnings.Add($"扫描过程出现异常：{ex.Message}");
            Log.Error(ex, "An error occurs when scanning files");
        }

        return result;
    }

    public VideoInventory BuildVideoInventory(IEnumerable<string> validDirs, List<string>? warnings = null)
    {
        var inventory = new VideoInventory();
        foreach (var dir in validDirs)
        {
            if (!Directory.Exists(dir)) continue;
            try
            {
                var files = Directory.EnumerateFiles(dir, "*.*", SafeRecurseOptions)
                    .Where(IsVideoFile)
                    .Where(IsNotPreviewFile);

                foreach (var file in files)
                {
                    inventory.AllVideoFiles.Add(file);

                    var parentDir = Path.GetDirectoryName(file) ?? string.Empty;
                    if (!inventory.ByDirectory.TryGetValue(parentDir, out var dirList))
                    {
                        dirList = new List<string>();
                        inventory.ByDirectory[parentDir] = dirList;
                    }
                    dirList.Add(file);

                    var fileNameWithExt = Path.GetFileName(file);
                    if (!inventory.ByFileName.TryGetValue(fileNameWithExt, out var nameList))
                    {
                        nameList = new List<string>();
                        inventory.ByFileName[fileNameWithExt] = nameList;
                    }
                    nameList.Add(file);

                    var fileName = Path.GetFileNameWithoutExtension(file);
                    var imdbId = ExtractImdbId(fileName);
                    if (imdbId != null)
                    {
                        if (!inventory.ByImdbId.TryGetValue(imdbId, out var idList))
                        {
                            idList = new List<string>();
                            inventory.ByImdbId[imdbId] = idList;
                        }
                        idList.Add(file);
                    }
                    else
                    {
                        inventory.UncodedVideoFiles.Add(file);
                    }
                }
            }
            catch (Exception ex)
            {
                warnings?.Add($"遍历目录视频失败（{dir}）：{ex.Message}");
                Log.Error(ex, "Error enumerating video files in {Dir}", dir);
            }
        }

        foreach (var list in inventory.ByImdbId.Values)
            list.Sort(StringComparer.OrdinalIgnoreCase);
        foreach (var list in inventory.ByDirectory.Values)
            list.Sort(StringComparer.OrdinalIgnoreCase);

        return inventory;
    }

    private List<Movie> ProcessNfos(
        List<string> nfos,
        VideoInventory inventory,
        DateTime cutoff,
        bool filterByDate,
        ScanResult scanResult,
        HashSet<string> claimedVideoPaths)
    {
        var movies = new List<Movie>();
        var knownIds = new HashSet<string>(scanResult.AllImdbIds, StringComparer.OrdinalIgnoreCase);

        foreach (var nfo in nfos)
        {
            try
            {
                var movie = _xmlProcessor.ParseXmlFile(nfo);
                if (movie == null)
                {
                    scanResult.SkippedNfoCount++;
                    continue;
                }

                var nfoDir = Path.GetDirectoryName(nfo) ?? string.Empty;
                var nfoFileName = Path.GetFileNameWithoutExtension(nfo);

                // 按优先级确定番号：NFO 显式 <num>/<uniqueid>/<id> -> 标题提取 -> NFO 文件名提取
                var imdb = NormalizeExplicitId(movie.ImdbId)
                    ?? ExtractImdbIdFromTitle(movie.Title)
                    ?? ExtractImdbId(nfoFileName);

                var matchedVideos = ResolveVideosForNfo(nfoDir, nfoFileName, imdb, inventory, claimedVideoPaths);
                if (matchedVideos == null || matchedVideos.Count == 0)
                {
                    scanResult.SkippedNfoCount++;
                    Log.Warning("Skipped nfo file: {Nfo} because no matching video file was found.", nfo);
                    continue;
                }

                if (string.IsNullOrEmpty(imdb))
                {
                    imdb = ExtractImdbId(Path.GetFileNameWithoutExtension(matchedVideos[0]))
                        ?? BuildLocalOrphanId(matchedVideos[0]);
                }

                movie.ImdbId = imdb;
                if (knownIds.Add(imdb))
                    scanResult.AllImdbIds.Add(imdb);

                foreach (var v in matchedVideos)
                    claimedVideoPaths.Add(v);

                // 时间范围筛选：检查 NFO 和视频文件的创建时间/修改时间，避免复制/移动的新文件被漏扫
                if (filterByDate && !IsWithinDateRange(nfo, matchedVideos, cutoff))
                    continue;

                movie.MovieLocation = string.Join("|", matchedVideos);

                var movieDir = Path.GetDirectoryName(matchedVideos[0])!;
                var movieStem = Path.GetFileNameWithoutExtension(matchedVideos[0]);

                movie.FanArtLocation = ResolveCompanionImageInDir(movieDir, imdb, movieStem, nfoFileName, "fanart") ?? string.Empty;
                movie.PosterFileLocation = ResolveCompanionImageInDir(movieDir, imdb, movieStem, nfoFileName, "poster") ?? string.Empty;
                movie.DateAdded = File.GetCreationTime(matchedVideos[0]).ToString("yyyy-MM-dd");
                movie.HasNfo = true;
                if (string.IsNullOrWhiteSpace(movie.Title))
                    movie.Title = BuildOrphanTitle(matchedVideos[0], imdb);

                movies.Add(movie);
            }
            catch (Exception ex)
            {
                scanResult.SkippedNfoCount++;
                scanResult.Warnings.Add($"解析 NFO 失败（{Path.GetFileName(nfo)}）：{ex.Message}");
                Log.Error(ex, "An error occurs when processing nfo file: {Nfo}", nfo);
            }
        }

        return movies;
    }

    private static List<string>? ResolveVideosForNfo(
        string nfoDir,
        string nfoFileName,
        string? imdb,
        VideoInventory inventory,
        HashSet<string> claimedVideoPaths)
    {
        // 1) 同目录下按番号匹配
        if (!string.IsNullOrEmpty(imdb) && inventory.ByDirectory.TryGetValue(nfoDir, out var dirVideos))
        {
            var sameDirById = dirVideos
                .Where(v => string.Equals(ExtractImdbId(Path.GetFileNameWithoutExtension(v)), imdb, StringComparison.OrdinalIgnoreCase))
                .ToList();
            if (sameDirById.Count > 0) return sameDirById;

            // 2) 同目录下同名视频文件（例如 movie.nfo + movie.mp4）
            var sameStem = dirVideos
                .Where(v => string.Equals(Path.GetFileNameWithoutExtension(v), nfoFileName, StringComparison.OrdinalIgnoreCase))
                .ToList();
            if (sameStem.Count > 0) return sameStem;

            // 3) 同目录下唯一未被占用的主视频文件（过滤预告片/样片）
            var unclaimed = dirVideos
                .Where(v => !claimedVideoPaths.Contains(v) && !IsTrailerOrSample(v))
                .ToList();
            if (unclaimed.Count == 1) return unclaimed;
        }

        // 4) 全局索引按番号回退查找
        if (!string.IsNullOrEmpty(imdb) && inventory.ByImdbId.TryGetValue(imdb, out var globalVideos) && globalVideos.Count > 0)
            return globalVideos;

        return null;
    }

    private List<Movie> ProcessOrphanVideos(
        VideoInventory inventory,
        List<string> knownImdbIds,
        HashSet<string> claimedVideoPaths,
        DateTime cutoff,
        bool filterByDate)
    {
        var movies = new List<Movie>();
        var known = new HashSet<string>(knownImdbIds, StringComparer.OrdinalIgnoreCase);

        // 1) 识别到标准番号/FC2 但无 NFO 的孤儿视频
        foreach (var kvp in inventory.ByImdbId)
        {
            if (known.Contains(kvp.Key)) continue;

            var files = kvp.Value.Where(f => !claimedVideoPaths.Contains(f)).ToList();
            if (files.Count == 0) continue;

            foreach (var f in files) claimedVideoPaths.Add(f);
            known.Add(kvp.Key);

            if (filterByDate && !files.Any(f => GetLatestTimestamp(f) >= cutoff))
                continue;

            movies.Add(CreateOrphanMovie(kvp.Key, files));
        }

        // 2) 无标准番号的本地视频（例如国产步兵片、中文命名视频、测试新加视频）
        var dirsWithMovies = new HashSet<string>(
            claimedVideoPaths.Select(p => Path.GetDirectoryName(p) ?? string.Empty),
            StringComparer.OrdinalIgnoreCase);

        foreach (var file in inventory.UncodedVideoFiles)
        {
            if (claimedVideoPaths.Contains(file)) continue;
            var parentDir = Path.GetDirectoryName(file) ?? string.Empty;

            // 同目录已有主影片时跳过 trailer/sample 样片，避免产生噪音条目
            if (dirsWithMovies.Contains(parentDir) && IsTrailerOrSample(file))
                continue;

            var localId = BuildLocalOrphanId(file);
            if (!known.Add(localId)) continue;

            claimedVideoPaths.Add(file);
            dirsWithMovies.Add(parentDir);

            if (filterByDate && GetLatestTimestamp(file) < cutoff)
                continue;

            movies.Add(CreateOrphanMovie(localId, [file]));
        }

        return movies;
    }

    private static Movie CreateOrphanMovie(string imdbId, List<string> files)
    {
        var firstFile = files[0];
        var movieDir = Path.GetDirectoryName(firstFile) ?? string.Empty;
        var movieStem = Path.GetFileNameWithoutExtension(firstFile);
        var poster = !string.IsNullOrEmpty(movieDir)
            ? ResolveCompanionImageInDir(movieDir, imdbId, movieStem, movieStem, "poster")
            : null;
        var fanart = !string.IsNullOrEmpty(movieDir)
            ? ResolveCompanionImageInDir(movieDir, imdbId, movieStem, movieStem, "fanart")
            : null;

        return new Movie
        {
            ImdbId = imdbId,
            Title = BuildOrphanTitle(firstFile, imdbId),
            MovieLocation = string.Join("|", files),
            PosterFileLocation = poster ?? string.Empty,
            FanArtLocation = fanart ?? string.Empty,
            DateAdded = File.GetCreationTime(firstFile).ToString("yyyy-MM-dd"),
            HasNfo = false,
        };
    }

    public static string? ResolveCompanionImageInDir(
        string directory,
        string imdbId,
        string? movieStem,
        string? nfoStem,
        string kind)
    {
        if (string.IsNullOrWhiteSpace(directory) || !Directory.Exists(directory))
            return null;

        var candidates = new List<string>();
        foreach (var ext in new[] { ".jpg", ".jpeg", ".png", ".webp" })
        {
            if (!string.IsNullOrWhiteSpace(movieStem))
                candidates.Add($"{movieStem}-{kind}{ext}");
            if (!string.IsNullOrWhiteSpace(nfoStem) && !string.Equals(nfoStem, movieStem, StringComparison.OrdinalIgnoreCase))
                candidates.Add($"{nfoStem}-{kind}{ext}");
            if (!string.IsNullOrWhiteSpace(imdbId))
                candidates.Add($"{imdbId}-{kind}{ext}");
            candidates.Add($"{kind}{ext}");
            candidates.Add($"movie-{kind}{ext}");
            if (string.Equals(kind, "poster", StringComparison.OrdinalIgnoreCase))
            {
                candidates.Add($"folder{ext}");
                candidates.Add($"cover{ext}");
            }
        }

        foreach (var name in candidates)
        {
            var path = Path.Combine(directory, name);
            if (File.Exists(path)) return path;
        }

        try
        {
            return Directory.EnumerateFiles(directory)
                .Where(f => ImageExtensions.Contains(Path.GetExtension(f), StringComparer.OrdinalIgnoreCase))
                .FirstOrDefault(f => Path.GetFileName(f).Contains(kind, StringComparison.OrdinalIgnoreCase));
        }
        catch
        {
            return null;
        }
    }

    public static string BuildLocalOrphanId(string filePath)
    {
        var stem = Path.GetFileNameWithoutExtension(filePath).Trim();
        var keySource = stem.ToLowerInvariant();
        if (stem.Length <= 3 || GenericVideoStems.Contains(stem))
        {
            var parent = Path.GetFileName(Path.GetDirectoryName(filePath) ?? string.Empty).Trim().ToLowerInvariant();
            if (!string.IsNullOrEmpty(parent))
                keySource = $"{parent}/{keySource}";
        }
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(keySource)))[..8];
        return $"LOCAL-{hash}";
    }

    private static bool IsTrailerOrSample(string filePath)
    {
        var stem = Path.GetFileNameWithoutExtension(filePath);
        return !string.IsNullOrEmpty(stem) && TrailerSampleRegex.IsMatch(stem);
    }

    private static bool IsWithinDateRange(string nfoPath, List<string> videoPaths, DateTime cutoff)
    {
        if (GetLatestTimestamp(nfoPath) >= cutoff) return true;
        return videoPaths.Any(v => GetLatestTimestamp(v) >= cutoff);
    }

    private static DateTime GetLatestTimestamp(string path)
    {
        var c = File.GetCreationTime(path);
        var w = File.GetLastWriteTime(path);
        return w > c ? w : c;
    }

    private static string BuildOrphanTitle(string filePath, string imdbId)
    {
        var name = Path.GetFileNameWithoutExtension(filePath);
        if (string.IsNullOrWhiteSpace(name)) return imdbId;

        if (imdbId.StartsWith("LOCAL-", StringComparison.OrdinalIgnoreCase))
        {
            var cleanLocal = EncodingTagRegex.Replace(name, string.Empty);
            cleanLocal = TitleEdgeTrimRegex.Replace(cleanLocal, string.Empty);
            return string.IsNullOrWhiteSpace(cleanLocal) ? name : cleanLocal;
        }

        var stripped = Fc2PpvRegex.Replace(name, string.Empty);
        stripped = Fc2ShortRegex.Replace(stripped, string.Empty);
        stripped = NumericPrefixRegex.Replace(stripped, string.Empty);
        stripped = AlphaNumPrefixRegex.Replace(stripped, string.Empty);
        stripped = StandardImdbRegex.Replace(stripped, string.Empty);
        stripped = EncodingTagRegex.Replace(stripped, string.Empty);
        stripped = TitleEdgeTrimRegex.Replace(stripped, string.Empty);

        return CjkRegex.IsMatch(stripped) ? stripped : imdbId;
    }

    private static string? NormalizeExplicitId(string? rawId)
    {
        if (string.IsNullOrWhiteSpace(rawId)) return null;
        var trimmed = rawId.Trim();
        var extracted = ExtractImdbId(trimmed);
        if (extracted != null) return extracted;
        // 保留合法自定义番号（避免路径分隔符等非法字符）
        if (trimmed.Length <= 40 && !trimmed.Contains('/') && !trimmed.Contains('\\') && !trimmed.Contains('?'))
            return trimmed.ToUpperInvariant();
        return null;
    }

    public static string? ExtractImdbIdFromTitle(string? title)
    {
        if (string.IsNullOrWhiteSpace(title)) return null;

        var firstToken = title.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        if (!string.IsNullOrEmpty(firstToken) && StrictImdbRegex.IsMatch(firstToken))
            return firstToken.ToUpperInvariant();

        return ExtractImdbId(title);
    }

    public static string? ExtractImdbId(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;

        var fc2Ppv = Fc2PpvRegex.Match(text);
        if (fc2Ppv.Success) return $"FC2-PPV-{fc2Ppv.Groups[1].Value}";

        var fc2Short = Fc2ShortRegex.Match(text);
        if (fc2Short.Success) return $"FC2-{fc2Short.Groups[1].Value}";

        var numPrefix = NumericPrefixRegex.Match(text);
        if (numPrefix.Success)
            return $"{numPrefix.Groups[1].Value.ToUpperInvariant()}-{numPrefix.Groups[2].Value}";

        var alphaNum = AlphaNumPrefixRegex.Match(text);
        if (alphaNum.Success)
            return $"{alphaNum.Groups[1].Value.ToUpperInvariant()}-{alphaNum.Groups[2].Value}";

        foreach (Match match in StandardImdbRegex.Matches(text))
        {
            var prefix = match.Groups[1].Value;
            if (NonCodePrefixes.Contains(prefix)) continue;
            return $"{prefix.ToUpperInvariant()}-{match.Groups[2].Value}";
        }

        return null;
    }

    private static bool IsNotPreviewFile(string path)
    {
        return !path.Contains($"{Path.DirectorySeparatorChar}.preview{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase);
    }
}
