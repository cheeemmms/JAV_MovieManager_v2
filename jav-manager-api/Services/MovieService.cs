using jav_manager_api.Data;
using jav_manager_api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.VisualBasic.FileIO;
using Serilog;

namespace jav_manager_api.Services;

public sealed record DeleteMovieResult(bool Found, bool Success, string? Error, List<string> RecycledFiles);

public class MovieService(AppDbContext _context, ScrapeService _scrapeService)
{
    private static readonly string[] CompanionExtensions = [".nfo", ".srt", ".ass", ".vtt"];

    public async Task<(int Added, int Updated)> InsertMoviesAsync(List<Movie> scannedMovies, bool scrapeActorInfo = false, bool forceUpdate = false)
    {
        var added = 0;
        var updated = 0;
        if (scannedMovies.Count == 0) return (0, 0);

        try
        {
            await EnsureActorsExistAsync(scannedMovies.SelectMany(m => m.MovieActors.Select(ma => ma.Actor.Name)).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList());
            await EnsureGenresExistAsync(scannedMovies.SelectMany(m => m.MovieGenres.Select(mg => mg.Genre.Name)).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList());
            await EnsureTagsExistAsync(scannedMovies.SelectMany(m => m.MovieTags.Select(mt => mt.Tag.Name)).Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList());

            if (scrapeActorInfo)
                await _scrapeService.ScrapeActorInfoAsync();

            var dbActors = (await _context.Actors.ToListAsync())
                .GroupBy(a => a.Name)
                .ToDictionary(g => g.Key, g => g.First());
            var dbGenres = (await _context.Genres.ToListAsync())
                .GroupBy(g => g.Name)
                .ToDictionary(g => g.Key, g => g.First());
            var dbTags = (await _context.Tags.ToListAsync())
                .GroupBy(t => t.Name)
                .ToDictionary(g => g.Key, g => g.First());

            foreach (var scannedMovie in scannedMovies)
            {
                try
                {
                    var existingMovie = await _context.Movies
                        .Include(m => m.MovieActors)
                        .Include(m => m.MovieGenres)
                        .Include(m => m.MovieTags)
                        .FirstOrDefaultAsync(m => m.ImdbId == scannedMovie.ImdbId);

                    if (existingMovie == null)
                    {
                        AddNewMovie(scannedMovie, dbActors, dbGenres, dbTags);
                        added++;
                    }
                    else
                    {
                        existingMovie.HasNfo = scannedMovie.HasNfo;
                        if (IsUpdated(scannedMovie, existingMovie) || forceUpdate)
                        {
                            UpdateExistingMovie(existingMovie, scannedMovie, dbActors, dbGenres, dbTags);
                            updated++;
                        }
                    }

                    await _context.SaveChangesAsync();
                }
                catch (Exception ex)
                {
                    Log.Error(ex, "An error occurs when processing movie: {ImdbId}", scannedMovie.ImdbId);
                }
            }

            Log.Debug("{Added} movies added, {Updated} movies updated.", added, updated);
        }
        catch (Exception ex)
        {
            Log.Error(ex, "An error occurs when processing movies.");
        }

        return (added, updated);
    }

    public async Task<List<string>> DeleteNonExistentMoviesAsync(List<string> existingImdbIds)
    {
        var existingSet = new HashSet<string>(existingImdbIds, StringComparer.OrdinalIgnoreCase);
        var allMovies = await _context.Movies.ToListAsync();
        var moviesToRemove = allMovies
            .Where(m => !existingSet.Contains(m.ImdbId))
            .ToList();

        if (moviesToRemove.Count == 0) return new List<string>();

        _context.Movies.RemoveRange(moviesToRemove);
        await _context.SaveChangesAsync();
        await CleanupOrphanedEntitiesAsync();

        return moviesToRemove.Select(m => m.ImdbId).ToList();
    }

    public async Task<DeleteMovieResult> DeleteMovieAsync(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null)
            return new DeleteMovieResult(false, false, null, []);

        HashSet<string> filesToDelete;
        List<string> videoDirectories;
        try
        {
            filesToDelete = CollectMovieFiles(movie);
            videoDirectories = GetVideoDirectories(movie);
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Failed to collect files for movie deletion: {ImdbId}", imdbId);
            return new DeleteMovieResult(true, false, $"收集待删除文件失败：{ex.Message}", []);
        }

        foreach (var file in filesToDelete)
        {
            if (!IsFixedDrive(file, out var driveError))
                return new DeleteMovieResult(true, false, driveError, []);
        }

        var recycledFiles = new List<string>();
        var failures = new List<string>();
        foreach (var file in filesToDelete)
        {
            try
            {
                FileSystem.DeleteFile(
                    file,
                    UIOption.OnlyErrorDialogs,
                    RecycleOption.SendToRecycleBin,
                    UICancelOption.DoNothing);
                recycledFiles.Add(file);
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Failed to move file to recycle bin: {File}", file);
                failures.Add($"{Path.GetFileName(file)}（{ex.Message}）");
            }
        }

        if (failures.Count > 0)
        {
            return new DeleteMovieResult(
                true,
                false,
                $"部分文件移入回收站失败，已保留片库记录：{string.Join("；", failures)}",
                recycledFiles);
        }

        try
        {
            _context.Movies.Remove(movie);
            await _context.SaveChangesAsync();
            await CleanupOrphanedEntitiesAsync();
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Failed to delete movie from database: {ImdbId}", imdbId);
            return new DeleteMovieResult(
                true,
                false,
                $"文件已移入回收站，但从数据库移除影片记录失败：{ex.Message}",
                recycledFiles);
        }

        CleanupEmptyMovieDirectories(videoDirectories);
        return new DeleteMovieResult(true, true, null, recycledFiles);
    }

    private static HashSet<string> CollectMovieFiles(Movie movie)
    {
        var files = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var videos = new List<string>();

        if (!string.IsNullOrWhiteSpace(movie.MovieLocation))
        {
            foreach (var rawPath in movie.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries))
            {
                var path = TryGetFullPath(rawPath);
                if (path == null || !File.Exists(path)) continue;
                videos.Add(path);
                files.Add(path);
            }
        }

        AddIfExists(files, movie.PosterFileLocation);
        AddIfExists(files, movie.FanArtLocation);

        var videoDirectories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var video in videos)
        {
            var dir = Path.GetDirectoryName(video);
            if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) continue;
            videoDirectories.Add(dir);

            var stem = Path.GetFileNameWithoutExtension(video);
            foreach (var extension in CompanionExtensions)
                AddIfExists(files, Path.Combine(dir, stem + extension));

            AddIfExists(files, Path.Combine(dir, movie.ImdbId + ".nfo"));
            AddIfExists(files, Path.Combine(dir, movie.ImdbId + "-poster.jpg"));
            AddIfExists(files, Path.Combine(dir, movie.ImdbId + "-fanart.jpg"));
            AddIfExists(files, Path.Combine(dir, stem + "-poster.jpg"));
            AddIfExists(files, Path.Combine(dir, stem + "-fanart.jpg"));

            var previewDir = Path.Combine(dir, ".preview");
            if (Directory.Exists(previewDir))
            {
                foreach (var previewFile in Directory.EnumerateFiles(previewDir))
                {
                    var name = Path.GetFileName(previewFile);
                    if (name.StartsWith(movie.ImdbId + "-", StringComparison.OrdinalIgnoreCase))
                        files.Add(Path.GetFullPath(previewFile));
                }
            }
        }

        foreach (var dir in videoDirectories)
        {
            var hasOtherVideo = Directory.EnumerateFiles(dir)
                .Select(Path.GetFullPath)
                .Any(file => !files.Contains(file) &&
                    FileScannerService.MovieExtensions.Contains(Path.GetExtension(file), StringComparer.OrdinalIgnoreCase));
            if (hasOtherVideo) continue;

            AddIfExists(files, Path.Combine(dir, "poster.jpg"));
            AddIfExists(files, Path.Combine(dir, "fanart.jpg"));

            foreach (var nfo in Directory.EnumerateFiles(dir, "*.nfo"))
                files.Add(Path.GetFullPath(nfo));

            foreach (var image in Directory.EnumerateFiles(dir, "*.jpg"))
            {
                var name = Path.GetFileName(image);
                if (name.Contains("poster", StringComparison.OrdinalIgnoreCase) ||
                    name.Contains("fanart", StringComparison.OrdinalIgnoreCase))
                    files.Add(Path.GetFullPath(image));
            }
        }

        return files;
    }

    private static List<string> GetVideoDirectories(Movie movie)
    {
        var directories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(movie.MovieLocation)) return [];

        foreach (var rawPath in movie.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries))
        {
            var path = TryGetFullPath(rawPath);
            if (path == null || !File.Exists(path)) continue;
            var dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir))
                directories.Add(dir);
        }

        return directories.ToList();
    }

    private static bool IsFixedDrive(string filePath, out string? error)
    {
        try
        {
            var root = Path.GetPathRoot(filePath);
            if (string.IsNullOrEmpty(root))
            {
                error = $"无法确定文件所在磁盘，已取消删除：{filePath}";
                return false;
            }

            var drive = new DriveInfo(root);
            if (drive.DriveType != DriveType.Fixed)
            {
                error = $"文件所在磁盘（{root}）不支持移入回收站，已取消删除：{filePath}";
                return false;
            }

            error = null;
            return true;
        }
        catch (Exception ex)
        {
            error = $"无法检查文件所在磁盘（{filePath}）：{ex.Message}";
            return false;
        }
    }

    private static void CleanupEmptyMovieDirectories(IEnumerable<string> videoDirectories)
    {
        foreach (var dir in videoDirectories.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            try
            {
                var previewDir = Path.Combine(dir, ".preview");
                if (Directory.Exists(previewDir) && !Directory.EnumerateFileSystemEntries(previewDir).Any())
                    Directory.Delete(previewDir, false);

                if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any())
                    Directory.Delete(dir, false);
            }
            catch (Exception ex)
            {
                Log.Warning(ex, "Failed to remove empty movie directory: {Directory}", dir);
            }
        }
    }

    private static void AddIfExists(HashSet<string> files, string? path)
    {
        var fullPath = TryGetFullPath(path);
        if (fullPath != null && File.Exists(fullPath))
            files.Add(fullPath);
    }

    private static string? TryGetFullPath(string? path)
    {
        if (string.IsNullOrWhiteSpace(path)) return null;
        try
        {
            return Path.GetFullPath(path.Trim());
        }
        catch (Exception)
        {
            return null;
        }
    }

    public async Task<(int Actors, int Genres, int Tags)> CleanupOrphanedEntitiesAsync()
    {
        var orphanedActors = await _context.Actors.Where(a => !a.MovieActors.Any()).ToListAsync();
        var orphanedGenres = await _context.Genres.Where(g => !g.MovieGenres.Any()).ToListAsync();
        var orphanedTags = await _context.Tags.Where(t => !t.MovieTags.Any()).ToListAsync();

        if (orphanedActors.Count > 0) _context.Actors.RemoveRange(orphanedActors);
        if (orphanedGenres.Count > 0) _context.Genres.RemoveRange(orphanedGenres);
        if (orphanedTags.Count > 0) _context.Tags.RemoveRange(orphanedTags);
        if (orphanedActors.Count + orphanedGenres.Count + orphanedTags.Count > 0)
            await _context.SaveChangesAsync();

        return (orphanedActors.Count, orphanedGenres.Count, orphanedTags.Count);
    }

    private async Task EnsureActorsExistAsync(List<string> actorNames)
    {
        if (actorNames.Count == 0) return;
        var existing = await _context.Actors.Where(a => actorNames.Contains(a.Name)).Select(a => a.Name).ToListAsync();
        foreach (var name in actorNames.Except(existing))
            _context.Actors.Add(new Actor { Name = name });
        await _context.SaveChangesAsync();
    }

    private async Task EnsureGenresExistAsync(List<string> genreNames)
    {
        if (genreNames.Count == 0) return;
        var existing = await _context.Genres.Where(g => genreNames.Contains(g.Name)).Select(g => g.Name).ToListAsync();
        foreach (var name in genreNames.Except(existing))
            _context.Genres.Add(new Genre { Name = name });
        await _context.SaveChangesAsync();
    }

    private async Task EnsureTagsExistAsync(List<string> tagNames)
    {
        if (tagNames.Count == 0) return;
        var existing = await _context.Tags.Where(t => tagNames.Contains(t.Name)).Select(t => t.Name).ToListAsync();
        foreach (var name in tagNames.Except(existing))
            _context.Tags.Add(new Tag { Name = name });
        await _context.SaveChangesAsync();
    }

    private void AddNewMovie(Movie movie, Dictionary<string, Actor> dbActors, Dictionary<string, Genre> dbGenres, Dictionary<string, Tag> dbTags)
    {
        var newMovie = new Movie
        {
            ImdbId = movie.ImdbId,
            Title = movie.Title,
            Plot = movie.Plot,
            Year = movie.Year,
            Runtime = movie.Runtime,
            Director = movie.Director,
            Studio = movie.Studio,
            PosterFileLocation = movie.PosterFileLocation,
            FanArtLocation = movie.FanArtLocation,
            MovieLocation = movie.MovieLocation,
            DateAdded = movie.DateAdded,
            ReleaseDate = movie.ReleaseDate,
            HasNfo = movie.HasNfo,
        };

        AddRelations(newMovie, movie, dbActors, dbGenres, dbTags);
        _context.Movies.Add(newMovie);
    }

    private void UpdateExistingMovie(Movie existing, Movie scanned, Dictionary<string, Actor> dbActors, Dictionary<string, Genre> dbGenres, Dictionary<string, Tag> dbTags)
    {
        existing.Title = scanned.Title;
        existing.Plot = scanned.Plot;
        existing.Year = scanned.Year;
        existing.Runtime = scanned.Runtime;
        existing.Director = scanned.Director;
        existing.Studio = scanned.Studio;
        if (!string.IsNullOrEmpty(scanned.PosterFileLocation) || !File.Exists(existing.PosterFileLocation))
            existing.PosterFileLocation = scanned.PosterFileLocation;
        if (!string.IsNullOrEmpty(scanned.FanArtLocation) || !File.Exists(existing.FanArtLocation))
            existing.FanArtLocation = scanned.FanArtLocation;
        existing.MovieLocation = scanned.MovieLocation;
        existing.ReleaseDate = scanned.ReleaseDate;
        existing.HasNfo = scanned.HasNfo;

        if (string.IsNullOrEmpty(existing.DateAdded) && !string.IsNullOrEmpty(scanned.DateAdded))
            existing.DateAdded = scanned.DateAdded;

        _context.MovieActors.RemoveRange(existing.MovieActors);
        _context.MovieGenres.RemoveRange(existing.MovieGenres);
        _context.MovieTags.RemoveRange(existing.MovieTags);

        AddRelations(existing, scanned, dbActors, dbGenres, dbTags);
    }

    private static void AddRelations(Movie target, Movie source, Dictionary<string, Actor> dbActors, Dictionary<string, Genre> dbGenres, Dictionary<string, Tag> dbTags)
    {
        var addedActors = new HashSet<int>();
        foreach (var ma in source.MovieActors)
            if (dbActors.TryGetValue(ma.Actor.Name, out var actor) && addedActors.Add(actor.Id))
                target.MovieActors.Add(new MovieActor { ImdbId = source.ImdbId, ActorId = actor.Id });

        var addedGenres = new HashSet<int>();
        foreach (var mg in source.MovieGenres)
            if (dbGenres.TryGetValue(mg.Genre.Name, out var genre) && addedGenres.Add(genre.Id))
                target.MovieGenres.Add(new MovieGenre { ImdbId = source.ImdbId, GenreId = genre.Id });

        var addedTags = new HashSet<int>();
        foreach (var mt in source.MovieTags)
            if (dbTags.TryGetValue(mt.Tag.Name, out var tag) && addedTags.Add(tag.Id))
                target.MovieTags.Add(new MovieTag { ImdbId = source.ImdbId, TagId = tag.Id });
    }

    private static bool IsUpdated(Movie scanned, Movie existing)
    {
        return scanned.Title != existing.Title
            || scanned.Plot != existing.Plot
            || scanned.Year != existing.Year
            || scanned.Runtime != existing.Runtime
            || scanned.Director != existing.Director
            || scanned.Studio != existing.Studio
            || scanned.ReleaseDate != existing.ReleaseDate
            || scanned.MovieLocation != existing.MovieLocation
            || (!string.IsNullOrEmpty(scanned.PosterFileLocation) && scanned.PosterFileLocation != existing.PosterFileLocation)
            || (!string.IsNullOrEmpty(scanned.FanArtLocation) && scanned.FanArtLocation != existing.FanArtLocation)
            || (scanned.HasNfo && !existing.HasNfo)
            || (existing.MovieActors.Count == 0 && scanned.MovieActors.Count > 0)
            || (existing.MovieGenres.Count == 0 && scanned.MovieGenres.Count > 0);
    }
}
