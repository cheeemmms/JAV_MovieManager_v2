using System.Diagnostics;
using System.Runtime.InteropServices;
using jav_manager_api.Data;
using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MoviesController : ControllerBase
{
    private readonly MovieService _movieService;
    private readonly FileScannerService _scannerService;
    private readonly AppDbContext _context;

    public MoviesController(MovieService movieService, FileScannerService scannerService, AppDbContext context)
    {
        _movieService = movieService;
        _scannerService = scannerService;
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<List<MovieViewModel>>> GetAll(
        [FromQuery] string sortBy = "DateAdded",
        [FromQuery] string sortOrder = "desc")
    {
        var movies = await _movieService.GetAllMoviesAsync(sortBy, sortOrder);
        return Ok(movies);
    }

    [HttpGet("{imdbId}")]
    public async Task<ActionResult<MovieViewModel>> GetById(string imdbId)
    {
        var movie = await _movieService.GetByImdbIdAsync(imdbId);
        if (movie == null) return NotFound();
        return Ok(movie);
    }

    [HttpGet("recent")]
    public async Task<ActionResult<List<MovieViewModel>>> GetRecent(
        [FromQuery] int days = 30,
        [FromQuery] int limit = 50)
    {
        var movies = await _movieService.GetRecentAsync(days, limit);
        return Ok(movies);
    }

    [HttpGet("years")]
    public async Task<ActionResult<List<int>>> GetYears()
    {
        var years = await _movieService.GetAllYearsAsync();
        return Ok(years);
    }

    [HttpGet("favorites")]
    public async Task<ActionResult<List<MovieViewModel>>> GetFavorites()
    {
        var movies = await _movieService.GetFavoritesAsync();
        return Ok(movies);
    }

    [HttpPost("filter")]
    public async Task<ActionResult<FilterResponse>> Filter([FromBody] FilterRequest request)
    {
        var result = await _movieService.FilterAsync(request);
        return Ok(result);
    }

    [HttpPost("search")]
    public async Task<ActionResult<List<MovieViewModel>>> Search([FromBody] SearchRequest request)
    {
        var movies = await _movieService.SearchAsync(request.SearchTerm, request.Page, request.PageSize);
        return Ok(movies);
    }

    [HttpPost("favorite/{imdbId}")]
    public async Task<ActionResult> ToggleFavorite(string imdbId)
    {
        var result = await _movieService.ToggleFavoriteAsync(imdbId);
        return Ok(new { imdbId, favorite = result });
    }

    [HttpPost("scan")]
    public async Task<ActionResult> Scan([FromBody] ScanRequest request)
    {
        var scanNoMetadata = true;
        var setting = await _context.UserSettings.FirstOrDefaultAsync(s => s.Key == "ScanNoMetadataMovies");
        if (setting != null && bool.TryParse(setting.Value, out var parsed))
            scanNoMetadata = parsed;

        var scanResult = _scannerService.ScanFiles(request.Directory, request.DateRange, scanNoMetadata);
        await _movieService.InsertMoviesAsync(scanResult.Movies, request.ScrapeActorInfo, request.ForceUpdate);
        await _movieService.DeleteNonExistentMoviesAsync(scanResult.AllImdbIds);

        return Ok(new { scanned = scanResult.Movies.Count, total = await _movieService.GetCountAsync() });
    }
    [HttpPost("{imdbId}/open-folder")]
    public async Task<ActionResult> OpenFolder(string imdbId)
    {
        var movie = await _movieService.GetByImdbIdAsync(imdbId);
        if (movie == null) return NotFound();

        var locations = movie.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries);
        if (locations.Length == 0) return NotFound();

        var filePath = locations[0];
        if (!System.IO.File.Exists(filePath))
        {
            var dir = System.IO.Path.GetDirectoryName(filePath);
            if (dir != null && System.IO.Directory.Exists(dir))
            {
                LaunchExplorer(dir);
                return Ok(new { opened = dir });
            }
            return NotFound();
        }

        LaunchExplorer($"/select,\"{filePath}\"");
        return Ok(new { opened = filePath });
    }

    private static void LaunchExplorer(string arguments)
    {
        var process = Process.Start("explorer.exe", arguments);
        if (process != null)
        {
            process.WaitForInputIdle(500);
            SetForegroundWindow(process.MainWindowHandle);
        }
    }

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);
}

public class ScanRequest
{
    public string Directory { get; set; } = string.Empty;
    public int DateRange { get; set; } = -1;
    public bool ScrapeActorInfo { get; set; }
    public bool ForceUpdate { get; set; }
}
