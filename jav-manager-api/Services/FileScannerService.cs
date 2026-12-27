using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Serilog;
using System.Text.RegularExpressions;

namespace jav_manager_api.Services;

public class FileScannerService(XmlProcessor _xmlProcessor)
{
    private static readonly List<string> MovieExtensions = new() { ".avi", ".mp4", ".wmv", ".mkv" };
    private static readonly Regex StrictImdbRegex = new(@"^[A-Z]{4}-\d{3,}$", RegexOptions.Compiled);
    private static readonly Regex ImdbIdRegex = new(@"[A-Z]{3,5}-\d{2,5}", RegexOptions.Compiled);
    private static readonly Regex Fc2Regex = new(@"FC2-PPV-\d{4,}|FC2-\d{4,}", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex CjkRegex = new(@"[\p{IsHiragana}\p{IsKatakana}\p{IsCJKUnifiedIdeographs}\p{IsCJKUnifiedIdeographsExtensionA}]", RegexOptions.Compiled);
    private static readonly Regex TitleEdgeTrimRegex = new(@"^[\s._\-+@~\[\]()（）]+|[\s._\-+@~\[\]()（）]+$", RegexOptions.Compiled);
    private static readonly Regex EncodingTagRegex = new(
        @"[\s._\-]*\b(H\s?\d{3}|HEVC|x26[45]|AVC|4K|1080[Pp]|720[Pp]|480[Pp]|60FPS|WEB-?DL|MP4|MKV|AVI|WMV)\b\s*$",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly EnumerationOptions SafeRecurseOptions = new()
    {
        RecurseSubdirectories = true,
        IgnoreInaccessible = true,
        AttributesToSkip = FileAttributes.System,
    };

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

    public ScanResult ScanFiles(string rootDirectory, int dateRange = -1, bool includeNoMetadata = true)
    {
        var result = new ScanResult();
        var dirs = SplitDirectories(rootDirectory);
        if (dirs.Count == 0)
        {
            result.HadFatalError = true;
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
                result.Warnings.Add($"目录不存在或未挂载：{dir}");
            }
        }

        if (result.ValidDirectories.Count == 0)
        {
            result.HadFatalError = true;
            return result;
        }

        try
        {
            var movieFileIndex = BuildMovieFileIndex(result.ValidDirectories, result);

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

            var nfosToProcess = dateRange == -1
                ? allNfos
                : allNfos.Where(f => File.GetCreationTime(f) >= DateTime.Now.AddDays(-dateRange)).ToList();

            result.Movies = ProcessNfos(nfosToProcess, movieFileIndex, result.AllImdbIds, result);

            if (includeNoMetadata)
            {
                result.Movies.AddRange(ProcessOrphanVideos(movieFileIndex, result.AllImdbIds));
            }

            // 保护：所有仍存在于磁盘的视频番号都加入 AllImdbIds，避免被清理逻辑误删
            var allIdSet = new HashSet<string>(result.AllImdbIds, StringComparer.OrdinalIgnoreCase);
            foreach (var key in movieFileIndex.Keys)
            {
                if (allIdSet.Add(key))
                    result.AllImdbIds.Add(key);
            }

            if (dateRange != -1)
            {
                foreach (var nfo in allNfos.Except(nfosToProcess))
                {
                    var imdbId = ExtractImdbIdFromNfo(nfo);
                    if (!string.IsNullOrEmpty(imdbId) && allIdSet.Add(imdbId))
                        result.AllImdbIds.Add(imdbId);
                }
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

    private Dictionary<string, List<string>> BuildMovieFileIndex(IEnumerable<string> dirs, ScanResult scanResult)
    {
        var index = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        foreach (var dir in dirs)
        {
            try
            {
                var files = Directory.EnumerateFiles(dir, "*.*", SafeRecurseOptions)
                    .Where(f => MovieExtensions.Any(ext => f.EndsWith(ext, StringComparison.OrdinalIgnoreCase)))
                    .Where(IsNotPreviewFile);

                foreach (var file in files)
                {
                    var fileName = Path.GetFileNameWithoutExtension(file);
                    var imdbId = ExtractImdbId(fileName);
                    if (imdbId != null)
                    {
                        if (!index.ContainsKey(imdbId))
                            index[imdbId] = new List<string>();
                        index[imdbId].Add(file);
                    }
                }
            }
            catch (Exception ex)
            {
                scanResult.HadFatalError = true;
                scanResult.Warnings.Add($"遍历目录视频失败（{dir}）：{ex.Message}");
                Log.Error(ex, "Error enumerating video files in {Dir}", dir);
            }
        }
        return index;
    }

    private List<Movie> ProcessNfos(
        List<string> nfos,
        Dictionary<string, List<string>> movieFileIndex,
        List<string> allImdbIds,
        ScanResult scanResult)
    {
        var movies = new List<Movie>();
        foreach (var nfo in nfos)
        {
            try
            {
                var movie = _xmlProcessor.ParseXmlFile(nfo);
                if (movie == null) continue;

                var imdb = ExtractImdbIdFromTitle(movie.Title);
                if (string.IsNullOrEmpty(imdb)) continue;

                movie.ImdbId = imdb;
                allImdbIds.Add(imdb);

                if (!movieFileIndex.TryGetValue(imdb, out var movieFileLoc) || movieFileLoc.Count == 0)
                {
                    Log.Warning("Skipped nfo file: {Nfo} because the movie location is null.", nfo);
                    continue;
                }

                movie.MovieLocation = string.Join("|", movieFileLoc);

                var nfoFileName = Path.GetFileNameWithoutExtension(nfo);
                var moviePath = Path.GetDirectoryName(movieFileLoc.First())!;
                var movieName = Path.GetFileNameWithoutExtension(movieFileLoc.First());

                var fanArtLoc = Directory.GetFiles(moviePath, $"{movieName}-fanart.jpg").FirstOrDefault()
                    ?? Directory.GetFiles(moviePath, $"{nfoFileName}-fanart.jpg").FirstOrDefault()
                    ?? Directory.GetFiles(moviePath).FirstOrDefault(f => Path.GetFileName(f).Contains("fanart", StringComparison.OrdinalIgnoreCase));

                var posterLoc = Directory.GetFiles(moviePath, $"{movieName}-poster.jpg").FirstOrDefault()
                    ?? Directory.GetFiles(moviePath, $"{nfoFileName}-poster.jpg").FirstOrDefault()
                    ?? Directory.GetFiles(moviePath).FirstOrDefault(f => Path.GetFileName(f).Contains("poster", StringComparison.OrdinalIgnoreCase));

                movie.FanArtLocation = fanArtLoc ?? string.Empty;
                movie.PosterFileLocation = posterLoc ?? string.Empty;
                movie.DateAdded = File.GetCreationTime(movieFileLoc.First()).ToString("yyyy-MM-dd");
                movie.HasNfo = true;

                movies.Add(movie);
            }
            catch (Exception ex)
            {
                scanResult.Warnings.Add($"解析 NFO 失败（{Path.GetFileName(nfo)}）：{ex.Message}");
                Log.Error(ex, "An error occurs when processing nfo file: {Nfo}", nfo);
            }
        }
        return movies;
    }

    private List<Movie> ProcessOrphanVideos(Dictionary<string, List<string>> movieFileIndex, List<string> knownImdbIds)
    {
        var movies = new List<Movie>();
        var known = new HashSet<string>(knownImdbIds, StringComparer.OrdinalIgnoreCase);
        foreach (var kvp in movieFileIndex)
        {
            if (known.Contains(kvp.Key)) continue;

            var files = kvp.Value;
            var firstFile = files.First();
            movies.Add(new Movie
            {
                ImdbId = kvp.Key,
                Title = BuildOrphanTitle(firstFile, kvp.Key),
                MovieLocation = string.Join("|", files),
                PosterFileLocation = string.Empty,
                FanArtLocation = string.Empty,
                DateAdded = File.GetCreationTime(firstFile).ToString("yyyy-MM-dd"),
                HasNfo = false,
            });
        }
        return movies;
    }

    // 无 NFO 影片没有元数据，标题只能取自文件名。若番号之外还带有手写的中文/日文描述
    // （如 "XXN-001 性奴play.mp4"）就用它，比一串番号可读得多；若剔除番号后只剩编码
    // 噪声（FC2 转码片常见的 ".H265" / "hhd800.com@…_3"），则回退为番号本身。
    private static string BuildOrphanTitle(string filePath, string imdbId)
    {
        var name = Path.GetFileNameWithoutExtension(filePath);
        if (string.IsNullOrWhiteSpace(name)) return imdbId;

        var stripped = Fc2Regex.Replace(name, string.Empty);
        stripped = ImdbIdRegex.Replace(stripped, string.Empty);
        stripped = EncodingTagRegex.Replace(stripped, string.Empty);
        stripped = TitleEdgeTrimRegex.Replace(stripped, string.Empty);

        return CjkRegex.IsMatch(stripped) ? stripped : imdbId;
    }

    private string? ExtractImdbIdFromNfo(string nfoPath)
    {
        try
        {
            var title = _xmlProcessor.ParseXmlFile(nfoPath)?.Title;
            return ExtractImdbIdFromTitle(title);
        }
        catch
        {
            return null;
        }
    }

    private static string? ExtractImdbIdFromTitle(string? title)
    {
        if (string.IsNullOrEmpty(title)) return null;

        var fc2 = Fc2Regex.Match(title);
        if (fc2.Success) return fc2.Value.ToUpperInvariant();

        var imdb = title.Split(' ')[0];
        if (StrictImdbRegex.IsMatch(imdb)) return imdb;

        var match = ImdbIdRegex.Match(title);
        return match.Success ? match.Value : null;
    }

    private static string? ExtractImdbId(string text)
    {
        if (string.IsNullOrEmpty(text)) return null;

        var fc2 = Fc2Regex.Match(text);
        if (fc2.Success) return fc2.Value.ToUpperInvariant();

        var match = ImdbIdRegex.Match(text);
        return match.Success ? match.Value : null;
    }

    private static bool IsNotPreviewFile(string path)
    {
        return !path.Contains($"{Path.DirectorySeparatorChar}.preview{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase);
    }
}
