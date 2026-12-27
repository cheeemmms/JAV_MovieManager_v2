using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/history")]
public class HistoryController(AppDbContext _context, WatchedMovieService _watchedMovieService) : ControllerBase
{

    [HttpPost]
    public async Task<ActionResult> Create([FromBody] CreateHistoryRequest request)
    {
        var history = new PlaybackHistory
        {
            MovieId = request.MovieId,
            StartedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss"),
            Duration = request.Duration,
            Percentage = request.Percentage,
            CreatedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss")
        };

        _context.PlaybackHistories.Add(history);
        await _context.SaveChangesAsync();

        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == request.MovieId);
        if (movie != null)
        {
            movie.PlayedCount++;
            if (request.Percentage > 0)
                movie.Progress = Math.Clamp(request.Percentage, 0, 100);
            movie.LastPlayedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss");
            await _context.SaveChangesAsync();

            // 观影片单快照（只增不减，删库后仍保留）
            await _watchedMovieService.RecordPlayStartAsync(request.MovieId);
        }

        return Ok(new { id = history.Id });
    }

    [HttpPatch("{id}")]
    public async Task<ActionResult> Update(int id, [FromBody] UpdateHistoryRequest request)
    {
        var history = await _context.PlaybackHistories.FindAsync(id);
        if (history == null) return NotFound();

        // 片单累计观看时长：按本次与上次上报的差值增量累加
        var deltaSec = request.Duration - history.Duration;

        var now = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss");
        var clampedPct = Math.Clamp(request.Percentage, 0, 100);
        history.EndedAt = now;
        history.Duration = Math.Max(history.Duration, request.Duration);
        history.Percentage = clampedPct;

        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == history.MovieId);
        if (movie != null)
        {
            if (clampedPct > 0)
                movie.Progress = clampedPct;
            movie.LastPlayedAt = now;
        }

        await _context.SaveChangesAsync();

        await _watchedMovieService.AddWatchDurationAsync(history.MovieId, deltaSec);

        return Ok();
    }

    [HttpGet("movie/{imdbId}")]
    public async Task<ActionResult> GetByMovie(string imdbId)
    {
        var histories = await _context.PlaybackHistories
            .Where(ph => ph.MovieId == imdbId)
            .OrderByDescending(ph => ph.StartedAt)
            .Take(50)
            .ToListAsync();
        return Ok(histories);
    }
}

public class CreateHistoryRequest
{
    public string MovieId { get; set; } = string.Empty;
    public int Duration { get; set; }
    public double Percentage { get; set; }
}

public class UpdateHistoryRequest
{
    public int Duration { get; set; }
    public double Percentage { get; set; }
}
