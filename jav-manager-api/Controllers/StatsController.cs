using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StatsController(StatsService _statsService, WatchedMovieService _watchedMovieService) : ControllerBase
{

    [HttpGet("dashboard")]
    public async Task<ActionResult<StatsResponse>> GetDashboard()
    {
        var stats = await _statsService.GetDashboardStatsAsync();
        return Ok(stats);
    }

    /// <summary>观影片单（只增不减）。filter: all | inLibrary | deleted</summary>
    [HttpGet("watchlist")]
    public async Task<ActionResult<List<WatchlistItemDto>>> GetWatchlist([FromQuery] string filter = "all")
    {
        var items = await _watchedMovieService.GetWatchlistAsync(filter);
        return Ok(items);
    }
}
