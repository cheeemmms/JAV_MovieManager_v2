using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Services;

/// <summary>
/// 观影片单（只增不减的快照表）的记录与查询。
/// 播放开始时 upsert 快照；进度上报时累加观看时长。
/// </summary>
public class WatchedMovieService
{
    private readonly AppDbContext _context;

    public WatchedMovieService(AppDbContext context)
    {
        _context = context;
    }

    private static string Now() => DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss");

    /// <summary>播放开始：新增或刷新快照，播放次数 +1。</summary>
    public async Task RecordPlayStartAsync(string imdbId)
    {
        var movie = await _context.Movies
            .Include(m => m.MovieActors)
            .ThenInclude(ma => ma.Actor)
            .FirstOrDefaultAsync(m => m.ImdbId == imdbId);

        // 影片不在库（理论上播放接口不会遇到），不记录
        if (movie == null) return;

        var actorNames = string.Join(", ", movie.MovieActors.Select(ma => ma.Actor.Name));
        var now = Now();

        var entry = await _context.WatchedMovies.FindAsync(imdbId);
        if (entry == null)
        {
            _context.WatchedMovies.Add(new WatchedMovie
            {
                ImdbId = imdbId,
                Title = movie.Title,
                Actors = actorNames,
                PlayCount = 1,
                TotalDurationSec = 0,
                FirstWatchedAt = now,
                LastWatchedAt = now,
            });
        }
        else
        {
            // 刷新快照（影片元数据可能后来补全），次数 +1
            entry.Title = movie.Title;
            entry.Actors = actorNames;
            entry.PlayCount++;
            entry.LastWatchedAt = now;
        }
        await _context.SaveChangesAsync();
    }

    /// <summary>进度上报：累加观看时长增量（delta 为本次上报与上次上报的差值）。</summary>
    public async Task AddWatchDurationAsync(string imdbId, int deltaSec)
    {
        if (deltaSec <= 0) return;
        var entry = await _context.WatchedMovies.FindAsync(imdbId);
        if (entry == null) return;
        entry.TotalDurationSec += deltaSec;
        await _context.SaveChangesAsync();
    }

    /// <summary>片单查询：filter = all | inLibrary | deleted。按最后观看时间倒序。</summary>
    public async Task<List<WatchlistItemDto>> GetWatchlistAsync(string filter)
    {
        var entries = await _context.WatchedMovies
            .OrderByDescending(w => w.LastWatchedAt)
            .ToListAsync();

        var libraryIds = (await _context.Movies.Select(m => m.ImdbId).ToListAsync()).ToHashSet();
        var actorNamesInLibrary = (await _context.Actors.Select(a => a.Name).ToListAsync()).ToHashSet();

        var items = entries.Select(w => new WatchlistItemDto
        {
            ImdbId = w.ImdbId,
            Title = w.Title,
            Actors = w.Actors
                .Split(", ", StringSplitOptions.RemoveEmptyEntries)
                .Select(name => new WatchlistActorDto { Name = name, InLibrary = actorNamesInLibrary.Contains(name) })
                .ToList(),
            PlayCount = w.PlayCount,
            TotalDurationSec = w.TotalDurationSec,
            FirstWatchedAt = w.FirstWatchedAt,
            LastWatchedAt = w.LastWatchedAt,
            InLibrary = libraryIds.Contains(w.ImdbId),
        });

        return filter switch
        {
            "inLibrary" => items.Where(i => i.InLibrary).ToList(),
            "deleted" => items.Where(i => !i.InLibrary).ToList(),
            _ => items.ToList(),
        };
    }
}
