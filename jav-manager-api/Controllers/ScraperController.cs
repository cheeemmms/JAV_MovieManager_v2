using System.IO;
using jav_manager_api.Data;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/scraper")]
public class ScraperController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly JavScraperService _javScraperService;

    public ScraperController(AppDbContext context, JavScraperService javScraperService)
    {
        _context = context;
        _javScraperService = javScraperService;
    }

    private async Task<string?> GetSetting(string key)
    {
        var s = await _context.UserSettings.FirstOrDefaultAsync(s => s.Key == key);
        return s?.Value;
    }

    [HttpPost("javsp/run")]
    public async Task<ActionResult> RunJavSp()
    {
        var enabled = await GetSetting("JavSP:Enabled");
        if (enabled == null || !bool.TryParse(enabled, out var isEnabled) || !isEnabled)
            return BadRequest(new { error = "JavSP 刮削未启用，请先在设置中开启。" });

        var movieDir = await GetSetting("MovieDirectory");
        var scanDirSetting = (await GetSetting("JavSP:ScanDirectory")) ?? movieDir;
        if (string.IsNullOrWhiteSpace(scanDirSetting))
            return BadRequest(new { error = "扫描目录为空，请设置影片目录或 JavSP 扫描目录。" });

        // 管理器影片目录可能为多目录（| 分隔）；JavSP v1 仅扫描首个目录
        var dirs = scanDirSetting.Split('|', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim()).Where(s => s.Length > 0).ToList();
        if (dirs.Count == 0)
            return BadRequest(new { error = "扫描目录为空，请设置影片目录或 JavSP 扫描目录。" });
        if (dirs.Count > 1)
            Log.Warning("JavSP v1 仅扫描多目录中的首个: {Dir}", dirs[0]);
        var scanDir = dirs[0];

        if (!Directory.Exists(scanDir))
            return BadRequest(new { error = $"扫描目录不存在: {scanDir}" });

        var proxyPort = (await GetSetting("JavSP:ProxyPort")) ?? "";
        var pythonPath = (await GetSetting("JavSP:PythonPath")) ?? "";
        var crawlers = (await GetSetting("JavSP:CrawlerSelection")) ?? "";

        var includeNoMetadata = true;
        var noMeta = await GetSetting("ScanNoMetadataMovies");
        if (noMeta != null && bool.TryParse(noMeta, out var v)) includeNoMetadata = v;

        var config = new JavSpRunConfig
        {
            ScanDirectory = scanDir,
            ProxyPort = proxyPort.Trim(),
            PythonPath = pythonPath.Trim(),
            Crawlers = crawlers.Trim(),
            IncludeNoMetadata = includeNoMetadata,
            ScrapeActorInfo = false,
            ForceUpdate = true,
        };

        if (_javScraperService.IsRunning)
            return Conflict(new { error = "已有 JavSP 刮削任务在运行。" });

        _javScraperService.RunAsync(config);
        return Accepted(new { status = "started" });
    }

    [HttpGet("javsp/progress")]
    public ActionResult GetJavSpProgress()
    {
        return Ok(_javScraperService.GetProgress());
    }
}
