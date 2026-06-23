using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Serilog;
using System.Text.RegularExpressions;

namespace jav_manager_api.Services;

public class FileScannerService
{
    private readonly XmlProcessor _xmlProcessor;
    private static readonly List<string> MovieExtensions = new() { ".avi", ".mp4", ".wmv", ".mkv" };
    private static readonly Regex StrictImdbRegex = new(@"^[A-Z]{4}-\d{3,}$", RegexOptions.Compiled);
    private static readonly Regex ImdbIdRegex = new(@"[A-Z]{3,5}-\d{2,5}", RegexOptions.Compiled);

    public FileScannerService(XmlProcessor xmlProcessor)
    {
        _xmlProcessor = xmlProcessor;
    }

    public ScanResult ScanFiles(string rootDirectory, int dateRange = -1)
    {
        var result = new ScanResult();
        try
        {
            var dirs = rootDirectory.Split('|', StringSplitOptions.RemoveEmptyEntries);

            var movieFileIndex = BuildMovieFileIndex(dirs);

            var allNfos = new List<string>();
            foreach (var dir in dirs)
            {
                allNfos.AddRange(Directory.EnumerateFiles(dir.Trim(), "*.nfo", SearchOption.AllDirectories)
                    .Where(IsNotPreviewFile));
            }

            var nfosToProcess = dateRange == -1
                ? allNfos
                : allNfos.Where(f => File.GetCreationTime(f) >= DateTime.Now.AddDays(-dateRange)).ToList();

            result.Movies = ProcessNfos(nfosToProcess, movieFileIndex, result.AllImdbIds);

            if (dateRange != -1)
            {
                foreach (var nfo in allNfos.Except(nfosToProcess))
                {
                    var imdbId = ExtractImdbIdFromNfo(nfo);
                    if (!string.IsNullOrEmpty(imdbId))
                        result.AllImdbIds.Add(imdbId);
                }
            }
        }
        catch (Exception ex)
        {
            Log.Error("An error occurs when scanning files!");
            Log.Error(ex.ToString());
        }
        return result;
    }

    public ScanResult ScanFiles(string rootDirectory, DateTime startDate)
    {
        var result = new ScanResult();
        try
        {
            var dirs = rootDirectory.Split('|', StringSplitOptions.RemoveEmptyEntries);

            var movieFileIndex = BuildMovieFileIndex(dirs);

            var allNfos = new List<string>();
            foreach (var dir in dirs)
            {
                allNfos.AddRange(Directory.EnumerateFiles(dir.Trim(), "*.nfo", SearchOption.AllDirectories)
                    .Where(IsNotPreviewFile));
            }

            var nfosToProcess = allNfos
                .Where(f => File.GetCreationTime(f) >= startDate)
                .ToList();

            result.Movies = ProcessNfos(nfosToProcess, movieFileIndex, result.AllImdbIds);

            foreach (var nfo in allNfos.Except(nfosToProcess))
            {
                var imdbId = ExtractImdbIdFromNfo(nfo);
                if (!string.IsNullOrEmpty(imdbId))
                    result.AllImdbIds.Add(imdbId);
            }
        }
        catch (Exception ex)
        {
            Log.Error("An error occurs when scanning files!");
            Log.Error(ex.ToString());
        }
        return result;
    }

    private Dictionary<string, List<string>> BuildMovieFileIndex(string[] dirs)
    {
        var index = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        foreach (var dir in dirs)
        {
            var files = Directory.EnumerateFiles(dir.Trim(), "*.*", SearchOption.AllDirectories)
                .Where(f => MovieExtensions.Any(ext => f.EndsWith(ext, StringComparison.OrdinalIgnoreCase)))
                .Where(IsNotPreviewFile);

            foreach (var file in files)
            {
                var fileName = Path.GetFileNameWithoutExtension(file);
                var match = ImdbIdRegex.Match(fileName);
                if (match.Success)
                {
                    var imdbId = match.Value;
                    if (!index.ContainsKey(imdbId))
                        index[imdbId] = new List<string>();
                    index[imdbId].Add(file);
                }
            }
        }
        return index;
    }

    private List<Movie> ProcessNfos(List<string> nfos, Dictionary<string, List<string>> movieFileIndex, List<string> allImdbIds)
    {
        var movies = new List<Movie>();
        var currentNfo = string.Empty;
        try
        {
            foreach (var nfo in nfos)
            {
                currentNfo = nfo;
                var movie = _xmlProcessor.ParseXmlFile(nfo);
                if (movie == null) continue;

                var imdb = ExtractImdbIdFromTitle(movie.Title);
                if (string.IsNullOrEmpty(imdb)) continue;

                movie.ImdbId = imdb;
                allImdbIds.Add(imdb);

                if (!movieFileIndex.TryGetValue(imdb, out var movieFileLoc) || movieFileLoc.Count == 0)
                {
                    Log.Warning("Skipped nfo file: {Nfo} because the movie location is null.", currentNfo);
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

                movies.Add(movie);
            }
        }
        catch (Exception ex)
        {
            Log.Error("An error occurs when processing nfo file: {Nfo}", currentNfo);
            Log.Error(ex.ToString());
        }
        return movies;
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

        var imdb = title.Split(' ')[0];
        if (StrictImdbRegex.IsMatch(imdb)) return imdb;

        var match = ImdbIdRegex.Match(title);
        return match.Success ? match.Value : null;
    }

    private static bool IsNotPreviewFile(string path)
    {
        return !path.Contains($"{Path.DirectorySeparatorChar}.preview{Path.DirectorySeparatorChar}");
    }
}
