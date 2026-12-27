using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Services;

public class MovieQueryService(AppDbContext context)
{
    private IQueryable<Movie> BaseQuery() => context.Movies
        .Include(m => m.MovieActors).ThenInclude(ma => ma.Actor)
        .Include(m => m.MovieGenres).ThenInclude(mg => mg.Genre)
        .Include(m => m.MovieTags).ThenInclude(mt => mt.Tag)
        .AsQueryable();

    public async Task<List<MovieViewModel>> GetAllMoviesAsync(string sortBy = "DateAdded", string sortOrder = "desc")
    {
        var movies = await ApplySorting(BaseQuery(), sortBy, sortOrder).ToListAsync();
        return movies.Select(MapToViewModel).ToList();
    }

    public async Task<MovieViewModel?> GetByImdbIdAsync(string imdbId)
    {
        var movie = await BaseQuery().FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        return movie == null ? null : MapToViewModel(movie);
    }

    public async Task<List<MovieViewModel>> GetRecentAsync(int days = 30, int limit = 50)
    {
        var cutoffDate = DateTime.Now.AddDays(-days).ToString("yyyy-MM-dd");
        var movies = await BaseQuery()
            .Where(m => m.DateAdded.CompareTo(cutoffDate) >= 0)
            .OrderByDescending(m => m.DateAdded)
            .Take(limit)
            .ToListAsync();
        return movies.Select(MapToViewModel).ToList();
    }

    public async Task<List<int>> GetAllYearsAsync()
    {
        return await context.Movies
            .Select(m => m.Year)
            .Distinct()
            .OrderByDescending(y => y)
            .ToListAsync();
    }

    public async Task<List<MovieViewModel>> GetFavoritesAsync()
    {
        var movies = await BaseQuery()
            .Where(m => m.Favorite == 1)
            .OrderByDescending(m => m.DateAdded)
            .ToListAsync();
        return movies.Select(MapToViewModel).ToList();
    }

    public async Task<FilterResponse> FilterAsync(FilterRequest request)
    {
        var query = BaseQuery();

        // SQLite 的 Contains 是二进制比较，番号大写存库时小写关键词搜不到，故统一折叠为小写再匹配
        var term = (request.SearchTerm ?? string.Empty).Trim().ToLowerInvariant();
        if (term.Length > 0)
            query = query.Where(m => m.ImdbId.ToLower().Contains(term) || m.Title.ToLower().Contains(term));

        if (request.FavoriteOnly)
            query = query.Where(m => m.Favorite == 1);

        if (string.Equals(request.NfoMode, "withNfo", StringComparison.OrdinalIgnoreCase))
            query = query.Where(m => m.HasNfo);
        else if (string.Equals(request.NfoMode, "noNfo", StringComparison.OrdinalIgnoreCase))
            query = query.Where(m => !m.HasNfo);

        if (request.Actors.Count > 0)
        {
            query = request.IsAndOperator
                ? query.Where(m => request.Actors.All(a => m.MovieActors.Any(ma => ma.Actor.Name == a)))
                : query.Where(m => m.MovieActors.Any(ma => request.Actors.Contains(ma.Actor.Name)));
        }

        if (request.Genres.Count > 0)
        {
            query = request.IsAndOperator
                ? query.Where(m => request.Genres.All(g => m.MovieGenres.Any(mg => mg.Genre.Name == g)))
                : query.Where(m => m.MovieGenres.Any(mg => request.Genres.Contains(mg.Genre.Name)));
        }

        if (request.Tags.Count > 0)
        {
            query = request.IsAndOperator
                ? query.Where(m => request.Tags.All(t => m.MovieTags.Any(mt => mt.Tag.Name == t)))
                : query.Where(m => m.MovieTags.Any(mt => request.Tags.Contains(mt.Tag.Name)));
        }

        if (request.Directors.Count > 0)
            query = query.Where(m => request.Directors.Contains(m.Director));

        if (request.Studios.Count > 0)
            query = query.Where(m => request.Studios.Contains(m.Studio));

        if (request.YearFrom.HasValue)
            query = query.Where(m => m.Year >= request.YearFrom.Value);
        if (request.YearTo.HasValue)
            query = query.Where(m => m.Year <= request.YearTo.Value);

        if (request.HeightFrom.HasValue)
        {
            var heightFromStr = $"{request.HeightFrom}cm";
            query = query.Where(m => m.MovieActors.Any(ma => ma.Actor.Height != string.Empty && ma.Actor.Height.CompareTo(heightFromStr) >= 0));
        }
        if (request.HeightTo.HasValue)
        {
            var heightToStr = $"{request.HeightTo}cm";
            query = query.Where(m => m.MovieActors.Any(ma => ma.Actor.Height != string.Empty && ma.Actor.Height.CompareTo(heightToStr) <= 0));
        }

        if (request.Cups.Count > 0)
            query = query.Where(m => m.MovieActors.Any(ma => request.Cups.Contains(ma.Actor.Cup.Replace(" Cup", ""))));

        if (request.AgeFrom.HasValue)
        {
            var birthCutoff = DateTime.Now.AddYears(-request.AgeFrom.Value).ToString("yyyy-MM-dd");
            query = query.Where(m => m.MovieActors.Any(ma =>
                ma.Actor.DateofBirth != string.Empty && ma.Actor.DateofBirth.CompareTo(birthCutoff) <= 0));
        }
        if (request.AgeTo.HasValue)
        {
            var birthCutoff = DateTime.Now.AddYears(-request.AgeTo.Value).ToString("yyyy-MM-dd");
            query = query.Where(m => m.MovieActors.Any(ma =>
                ma.Actor.DateofBirth != string.Empty && ma.Actor.DateofBirth.CompareTo(birthCutoff) >= 0));
        }

        if (request.RatingFrom.HasValue)
            query = query.Where(m => m.Rating >= request.RatingFrom.Value);
        if (request.PlayedMin.HasValue)
            query = query.Where(m => m.PlayedCount >= request.PlayedMin.Value);
        if (request.PlayedMax.HasValue)
            query = query.Where(m => m.PlayedCount <= request.PlayedMax.Value);

        var totalCount = await query.CountAsync();
        var items = await ApplySorting(query, request.SortBy, request.SortOrder)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync();

        return new FilterResponse
        {
            TotalCount = totalCount,
            Page = request.Page,
            PageSize = request.PageSize,
            Items = items.Select(MapToViewModel).ToList()
        };
    }

    public async Task<List<MovieViewModel>> SearchAsync(string searchTerm, int page = 1, int pageSize = 50)
    {
        var term = (searchTerm ?? string.Empty).Trim().ToLowerInvariant();
        if (term.Length == 0) return new List<MovieViewModel>();

        var movies = await BaseQuery()
            .Where(m => m.ImdbId.ToLower().Contains(term) || m.Title.ToLower().Contains(term))
            .OrderByDescending(m => m.DateAdded)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return movies.Select(MapToViewModel).ToList();
    }

    public async Task<bool> ToggleFavoriteAsync(string imdbId)
    {
        var movie = await context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null) return false;

        movie.Favorite = movie.Favorite == 1 ? 0 : 1;
        await context.SaveChangesAsync();
        return movie.Favorite == 1;
    }

    public Task<List<string>> GetAllDirectorsAsync() =>
        context.Movies
            .Where(m => !string.IsNullOrEmpty(m.Director))
            .Select(m => m.Director)
            .Distinct()
            .OrderBy(d => d)
            .ToListAsync();

    public Task<List<string>> GetAllStudiosAsync() =>
        context.Movies
            .Where(m => !string.IsNullOrEmpty(m.Studio))
            .Select(m => m.Studio)
            .Distinct()
            .OrderBy(s => s)
            .ToListAsync();

    public Task<int> GetCountAsync() => context.Movies.CountAsync();

    private static IQueryable<Movie> ApplySorting(IQueryable<Movie> query, string sortBy, string sortOrder)
    {
        var descending = sortOrder.Equals("desc", StringComparison.OrdinalIgnoreCase);

        return sortBy.ToLower() switch
        {
            "title" => descending ? query.OrderByDescending(m => m.Title) : query.OrderBy(m => m.Title),
            "year" => descending ? query.OrderByDescending(m => m.Year) : query.OrderBy(m => m.Year),
            "rating" => descending ? query.OrderByDescending(m => m.Rating) : query.OrderBy(m => m.Rating),
            "playcount" => descending ? query.OrderByDescending(m => m.PlayedCount) : query.OrderBy(m => m.PlayedCount),
            _ => descending ? query.OrderByDescending(m => m.DateAdded) : query.OrderBy(m => m.DateAdded),
        };
    }

    private static MovieViewModel MapToViewModel(Movie movie) => new()
    {
        ImdbId = movie.ImdbId,
        Title = movie.Title,
        Plot = movie.Plot,
        Director = movie.Director,
        Studio = movie.Studio,
        PosterFileLocation = movie.PosterFileLocation,
        FanArtLocation = movie.FanArtLocation,
        MovieLocation = movie.MovieLocation,
        DateAdded = movie.DateAdded,
        ReleaseDate = movie.ReleaseDate,
        LastPlayedAt = movie.LastPlayedAt,
        HasNfo = movie.HasNfo,
        Year = movie.Year,
        Runtime = movie.Runtime,
        PlayedCount = movie.PlayedCount,
        Progress = movie.Progress,
        Rating = movie.Rating,
        Favorite = movie.Favorite,
        Actors = movie.MovieActors.Select(ma => ma.Actor.Name).ToList(),
        Genres = movie.MovieGenres.Select(mg => mg.Genre.Name).ToList(),
        Tags = movie.MovieTags.Select(mt => mt.Tag.Name).ToList()
    };
}
