using jav_manager_api.Data;
using jav_manager_api.Models;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Services;

public class MovieService(AppDbContext _context, ScrapeService _scrapeService)
{

    public async Task InsertMoviesAsync(List<Movie> scannedMovies, bool scrapeActorInfo = false, bool forceUpdate = false)
    {
        var count = 0;
        try
        {
            await EnsureActorsExistAsync(scannedMovies.SelectMany(m => m.MovieActors.Select(ma => ma.Actor.Name)).Distinct().ToList());
            await EnsureGenresExistAsync(scannedMovies.SelectMany(m => m.MovieGenres.Select(mg => mg.Genre.Name)).Distinct().ToList());
            await EnsureTagsExistAsync(scannedMovies.SelectMany(m => m.MovieTags.Select(mt => mt.Tag.Name)).Distinct().ToList());

            if (scrapeActorInfo)
                await _scrapeService.ScrapeActorInfoAsync();

            var dbActors = await _context.Actors.ToDictionaryAsync(a => a.Name);
            var dbGenres = await _context.Genres.ToDictionaryAsync(g => g.Name);
            var dbTags = await _context.Tags.ToDictionaryAsync(t => t.Name);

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
                        count++;
                    }
                    else
                    {
                        existingMovie.HasNfo = scannedMovie.HasNfo;
                        if (IsUpdated(scannedMovie, existingMovie) || forceUpdate)
                        {
                            UpdateExistingMovie(existingMovie, scannedMovie, dbActors, dbGenres, dbTags);
                            count++;
                        }
                    }

                    await _context.SaveChangesAsync();
                }
                catch (Exception ex)
                {
                    Log.Error($"An error occurs when processing movie: {scannedMovie.ImdbId} \n\r");
                    Log.Error(ex.ToString());
                }
            }

            Log.Debug($"{count} movies have been added or updated!");
        }
        catch (Exception ex)
        {
            Log.Error("An error occurs when processing movies. \n\r");
            Log.Error(ex.ToString());
        }
    }

    public async Task<List<string>> DeleteNonExistentMoviesAsync(List<string> existingImdbIds)
    {
        var moviesToRemove = await _context.Movies
            .Where(m => !existingImdbIds.Contains(m.ImdbId))
            .ToListAsync();

        _context.Movies.RemoveRange(moviesToRemove);
        await _context.SaveChangesAsync();
        await CleanupOrphanedEntitiesAsync();

        return moviesToRemove.Select(m => m.ImdbId).ToList();
    }

    private async Task CleanupOrphanedEntitiesAsync()
    {
        var orphanedActors = await _context.Actors.Where(a => !a.MovieActors.Any()).ToListAsync();
        var orphanedGenres = await _context.Genres.Where(g => !g.MovieGenres.Any()).ToListAsync();
        var orphanedTags = await _context.Tags.Where(t => !t.MovieTags.Any()).ToListAsync();

        if (orphanedActors.Count > 0) _context.Actors.RemoveRange(orphanedActors);
        if (orphanedGenres.Count > 0) _context.Genres.RemoveRange(orphanedGenres);
        if (orphanedTags.Count > 0) _context.Tags.RemoveRange(orphanedTags);
        if (orphanedActors.Count + orphanedGenres.Count + orphanedTags.Count > 0)
            await _context.SaveChangesAsync();
    }

    private async Task EnsureActorsExistAsync(List<string> actorNames)
    {
        var existing = await _context.Actors.Where(a => actorNames.Contains(a.Name)).Select(a => a.Name).ToListAsync();
        foreach (var name in actorNames.Except(existing))
            _context.Actors.Add(new Actor { Name = name });
        await _context.SaveChangesAsync();
    }

    private async Task EnsureGenresExistAsync(List<string> genreNames)
    {
        var existing = await _context.Genres.Where(g => genreNames.Contains(g.Name)).Select(g => g.Name).ToListAsync();
        foreach (var name in genreNames.Except(existing))
            _context.Genres.Add(new Genre { Name = name });
        await _context.SaveChangesAsync();
    }

    private async Task EnsureTagsExistAsync(List<string> tagNames)
    {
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
        existing.PosterFileLocation = scanned.PosterFileLocation;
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
        foreach (var ma in source.MovieActors)
            if (dbActors.TryGetValue(ma.Actor.Name, out var actor))
                target.MovieActors.Add(new MovieActor { ImdbId = source.ImdbId, ActorId = actor.Id });

        foreach (var mg in source.MovieGenres)
            if (dbGenres.TryGetValue(mg.Genre.Name, out var genre))
                target.MovieGenres.Add(new MovieGenre { ImdbId = source.ImdbId, GenreId = genre.Id });

        foreach (var mt in source.MovieTags)
            if (dbTags.TryGetValue(mt.Tag.Name, out var tag))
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
            || scanned.MovieLocation != existing.MovieLocation;
    }
}
