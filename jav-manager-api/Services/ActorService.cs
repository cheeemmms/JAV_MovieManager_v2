using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Services;

public class ActorService(AppDbContext _context)
{

    public async Task<List<ActorViewModel>> GetAllAsync()
    {
        return await _context.Actors
            .OrderBy(a => a.Name)
            .Select(a => new ActorViewModel
            {
                Name = a.Name,
                DateofBirth = a.DateofBirth,
                Height = a.Height,
                Cup = a.Cup,
                Bust = a.Bust,
                Waist = a.Waist,
                Hips = a.Hips,
                Looks = a.Looks,
                Body = a.Body,
                SexAppeal = a.SexAppeal,
                Overall = a.Overall,
                LastUpdated = a.LastUpdated,
                Favorite = a.Favorite,
                MovieCount = a.MovieActors.Count,
            })
            .ToListAsync();
    }

    public async Task<List<ActorViewModel>> GetByNameAsync(string searchString)
    {
        return await _context.Actors
            .Where(a => a.Name.Contains(searchString))
            .OrderBy(a => a.Name)
            .Select(a => new ActorViewModel
            {
                Name = a.Name,
                DateofBirth = a.DateofBirth,
                Height = a.Height,
                Cup = a.Cup,
                Bust = a.Bust,
                Waist = a.Waist,
                Hips = a.Hips,
                Looks = a.Looks,
                Body = a.Body,
                SexAppeal = a.SexAppeal,
                Overall = a.Overall,
                LastUpdated = a.LastUpdated,
                Favorite = a.Favorite,
                MovieCount = a.MovieActors.Count,
            })
            .ToListAsync();
    }

    public async Task<List<string>> GetNamesByRangeAsync(int heightLower, int heightUpper, string cupLower, string cupUpper, int age)
    {
        var heightLowerStr = $"{heightLower}cm";
        var heightUpperStr = $"{heightUpper}cm";

        var query = _context.Actors.AsQueryable();

        if (heightLower != 140 || heightUpper != 190)
        {
            query = query.Where(a => a.Height != string.Empty && a.Height.CompareTo(heightLowerStr) >= 0 && a.Height.CompareTo(heightUpperStr) <= 0);
        }

        if (age != 50)
        {
            var cutoffDate = DateTime.Now.AddYears(-age).ToString("yyyy-MM-dd");
            query = query.Where(a => a.DateofBirth != string.Empty && a.DateofBirth.CompareTo(cutoffDate) <= 0);
        }

        if (cupLower != "A" || cupUpper != "Z")
        {
            var cupLowerStr = $"{cupLower} Cup";
            var cupUpperStr = $"{cupUpper} Cup";
            query = query.Where(a => a.Cup.CompareTo(cupLowerStr) >= 0 && a.Cup.CompareTo(cupUpperStr) <= 0);
        }

        return await query.OrderBy(a => a.Name).Select(a => a.Name).ToListAsync();
    }

    public async Task<List<string>> GetFavoriteActorNamesAsync()
    {
        return await _context.Actors.Where(a => a.Favorite == 1).Select(a => a.Name).ToListAsync();
    }

    public async Task<List<string>> GetLocalActorsAsync()
    {
        return await _context.MovieActors
            .Select(ma => ma.Actor.Name)
            .Distinct()
            .OrderBy(n => n)
            .ToListAsync();
    }

    public async Task<bool> ToggleFavoriteAsync(string actorName)
    {
        var actor = await _context.Actors.FirstOrDefaultAsync(a => a.Name == actorName);
        if (actor == null) return false;

        actor.Favorite = actor.Favorite == 1 ? 0 : 1;
        await _context.SaveChangesAsync();
        return actor.Favorite == 1;
    }

    public async Task<ActorViewModel?> GetDetailAsync(string name)
    {
        var actor = await _context.Actors
            .Include(a => a.MovieActors)
            .FirstOrDefaultAsync(a => a.Name == name);
        return actor == null ? null : MapToViewModel(actor);
    }

    public async Task<ActorStatsResponse?> GetStatsAsync(string name)
    {
        var actor = await _context.Actors
            .Include(a => a.MovieActors)
            .FirstOrDefaultAsync(a => a.Name == name);

        if (actor == null) return null;

        var movieIds = actor.MovieActors.Select(ma => ma.ImdbId).ToList();

        var totalPlayCount = await _context.Movies
            .Where(m => movieIds.Contains(m.ImdbId))
            .SumAsync(m => m.PlayedCount);

        var totalDuration = await _context.PlaybackHistories
            .Where(ph => movieIds.Contains(ph.MovieId))
            .SumAsync(ph => (long)ph.Duration);

        var averageRating = await _context.Movies
            .Where(m => movieIds.Contains(m.ImdbId) && m.Rating > 0)
            .Select(m => (double?)m.Rating)
            .AverageAsync() ?? 0;

        var favoriteMovieCount = await _context.Movies
            .Where(m => movieIds.Contains(m.ImdbId) && m.Favorite == 1)
            .CountAsync();

        var lastPlayed = await _context.PlaybackHistories
            .Where(ph => movieIds.Contains(ph.MovieId))
            .OrderByDescending(ph => ph.StartedAt)
            .Select(ph => ph.StartedAt)
            .FirstOrDefaultAsync();

        var thisMonth = DateTime.Now.ToString("yyyy-MM");
        var monthlyPlayCount = await _context.PlaybackHistories
            .Where(ph => movieIds.Contains(ph.MovieId) && ph.StartedAt.StartsWith(thisMonth))
            .CountAsync();

        return new ActorStatsResponse
        {
            MovieCount = movieIds.Count,
            TotalPlayCount = totalPlayCount,
            TotalDuration = totalDuration,
            AverageRating = Math.Round(averageRating, 1),
            FavoriteMovieCount = favoriteMovieCount,
            LastPlayedAt = lastPlayed,
            MonthlyPlayCount = monthlyPlayCount
        };
    }

    private ActorViewModel MapToViewModel(Actor actor)
    {
        return new ActorViewModel
        {
            Name = actor.Name,
            DateofBirth = actor.DateofBirth,
            Height = actor.Height,
            Cup = actor.Cup,
            Bust = actor.Bust,
            Waist = actor.Waist,
            Hips = actor.Hips,
            Looks = actor.Looks,
            Body = actor.Body,
            SexAppeal = actor.SexAppeal,
            Overall = actor.Overall,
            LastUpdated = actor.LastUpdated,
            Favorite = actor.Favorite,
            MovieCount = actor.MovieActors.Count
        };
    }
}
