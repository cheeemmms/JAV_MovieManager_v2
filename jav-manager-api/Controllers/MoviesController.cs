using System.Diagnostics;
using System.Runtime.InteropServices;
using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Serilog;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MoviesController(
    MovieService _movieService,
    MovieQueryService _query,
    FileScannerService _scannerService,
    StreamService _streamService,
    SettingsStore _settings) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<MovieViewModel>>> GetAll(
        [FromQuery] string sortBy = "DateAdded",
        [FromQuery] string sortOrder = "desc")
    {
        var movies = await _query.GetAllMoviesAsync(sortBy, sortOrder);
        return Ok(movies);
    }

    [HttpGet("{imdbId}")]
    public async Task<ActionResult<MovieViewModel>> GetById(string imdbId)
    {
        var movie = await _query.GetByImdbIdAsync(imdbId);
        if (movie == null) return NotFound();
        return Ok(movie);
    }

    [HttpGet("recent")]
    public async Task<ActionResult<List<MovieViewModel>>> GetRecent(
        [FromQuery] int days = 30,
        [FromQuery] int limit = 50)
    {
        var movies = await _query.GetRecentAsync(days, limit);
        return Ok(movies);
    }

    [HttpGet("years")]
    public async Task<ActionResult<List<int>>> GetYears()
    {
        var years = await _query.GetAllYearsAsync();
        return Ok(years);
    }

    [HttpGet("favorites")]
    public async Task<ActionResult<List<MovieViewModel>>> GetFavorites()
    {
        var movies = await _query.GetFavoritesAsync();
        return Ok(movies);
    }

    [HttpPost("filter")]
    public async Task<ActionResult<FilterResponse>> Filter([FromBody] FilterRequest request)
    {
        var result = await _query.FilterAsync(request);
        return Ok(result);
    }

    [HttpPost("search")]
    public async Task<ActionResult<List<MovieViewModel>>> Search([FromBody] SearchRequest request)
    {
        var movies = await _query.SearchAsync(request.SearchTerm, request.Page, request.PageSize);
        return Ok(movies);
    }

    [HttpPost("favorite/{imdbId}")]
    public async Task<ActionResult> ToggleFavorite(string imdbId)
    {
        var result = await _query.ToggleFavoriteAsync(imdbId);
        return Ok(new { imdbId, favorite = result });
    }

    [HttpPost("scan")]
    public async Task<ActionResult> Scan([FromBody] ScanRequest request)
    {
        var rawDir = string.IsNullOrWhiteSpace(request.Directory)
            ? (await _settings.GetAsync("MovieDirectory") ?? string.Empty)
            : request.Directory;

        var dirs = FileScannerService.SplitDirectories(rawDir);
        if (dirs.Count == 0)
            return BadRequest(new { error = "请先填写有效的影片目录路径。" });

        var normalizedDir = string.Join("|", dirs);
        var scanNoMetadata = request.ScanNoMetadataMovies
            ?? await _settings.GetBoolAsync("ScanNoMetadataMovies", true);

        // 同步保存清理后的目录与无 NFO 开关，避免设置与实际扫描不一致
        await _settings.SetManyAsync(new Dictionary<string, string>
        {
            ["MovieDirectory"] = normalizedDir,
            ["ScanNoMetadataMovies"] = scanNoMetadata ? "true" : "false",
        });

        var scanResult = _scannerService.ScanFiles(normalizedDir, request.DateRange, scanNoMetadata);
        if (scanResult.ValidDirectories.Count == 0)
        {
            var reason = scanResult.Warnings.FirstOrDefault() ?? "影片目录不存在或无法访问";
            return BadRequest(new { error = $"{reason}。已中止扫描以保护现有片库数据，可使用顶栏「自动检修」排查盘符或目录变动。" });
        }

        var (added, updated) = await _movieService.InsertMoviesAsync(scanResult.Movies, request.ScrapeActorInfo, request.ForceUpdate);

        var removed = new List<string>();
        // 安全守护：仅在全量扫描、无致命错误且所有配置目录均可访问时才执行清理，防止移动硬盘未挂载或目录异常误删全库
        if (!scanResult.HadFatalError && scanResult.MissingDirectories.Count == 0 && request.DateRange == -1)
        {
            var existingCount = await _query.GetCountAsync();
            if (scanResult.AllImdbIds.Count > 0 || existingCount == 0)
            {
                removed = await _movieService.DeleteNonExistentMoviesAsync(scanResult.AllImdbIds);
            }
            else
            {
                scanResult.Warnings.Add("未扫描到任何视频文件，已跳过自动清理以保护现有记录；若确需清空请使用「自动检修」。");
            }
        }
        else if (scanResult.MissingDirectories.Count > 0)
        {
            scanResult.Warnings.Add("存在未挂载或不可访问的影片目录，已跳过自动清理以防止误删。");
        }

        return Ok(new
        {
            scanned = scanResult.Movies.Count,
            added,
            updated,
            removed = removed.Count,
            total = await _query.GetCountAsync(),
            warnings = scanResult.Warnings,
            missingDirectories = scanResult.MissingDirectories,
        });
    }

    [HttpDelete("{imdbId}")]
    public async Task<ActionResult> Delete(string imdbId)
    {
        var result = await _movieService.DeleteMovieAsync(imdbId);
        if (!result.Found) return NotFound();
        if (!result.Success) return Conflict(new { error = result.Error });
        return Ok(new { deleted = imdbId, recycled = result.RecycledFiles });
    }

    [HttpPost("{imdbId}/open-folder")]
    public async Task<ActionResult> OpenFolder(string imdbId)
    {
        var movie = await _query.GetByImdbIdAsync(imdbId);
        if (movie == null)
            return NotFound(new { error = "片库中未找到该影片记录。" });

        var (filePath, healed) = await _streamService.ResolveAndHealVideoPathAsync(imdbId);
        if (!string.IsNullOrEmpty(filePath) && System.IO.File.Exists(filePath))
        {
            LaunchExplorer($"/select,\"{filePath}\"");
            return Ok(new { opened = filePath, healed });
        }

        var locations = movie.MovieLocation
            .Split('|', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim().Trim('"', '\''))
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .ToList();

        foreach (var loc in locations)
        {
            var dir = Path.GetDirectoryName(loc);
            if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir))
            {
                LaunchExplorer($"\"{dir}\"");
                return Ok(new { opened = dir, healed = false });
            }
            var relocatedDir = !string.IsNullOrEmpty(dir)
                ? FileScannerService.TryRelocatePathAcrossDrives(dir, expectDirectory: true)
                : null;
            if (!string.IsNullOrEmpty(relocatedDir))
            {
                LaunchExplorer($"\"{relocatedDir}\"");
                return Ok(new { opened = relocatedDir, healed = false });
            }
        }

        return NotFound(new { error = "找不到视频文件或其所在文件夹，可点击「自动检修定位」重新查找。" });
    }

    private static void LaunchExplorer(string arguments)
    {
        try
        {
            var process = Process.Start(new ProcessStartInfo
            {
                FileName = "explorer.exe",
                Arguments = arguments,
                UseShellExecute = true,
            });
            if (process != null)
            {
                try
                {
                    process.WaitForInputIdle(500);
                    if (process.MainWindowHandle != IntPtr.Zero)
                        SetForegroundWindow(process.MainWindowHandle);
                }
                catch
                {
                    // explorer.exe 常由主 Shell 进程接管后立刻退出，忽略等待失败
                }
            }
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Failed to launch explorer with args: {Args}", arguments);
            throw;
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
    public bool? ScanNoMetadataMovies { get; set; }
}
