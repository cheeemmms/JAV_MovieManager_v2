using System.IO;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Serilog;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/scraper")]
public class ScraperController(SettingsStore _settings, JavScraperService _javScraperService) : ControllerBase
{

    [HttpPost("javsp/run")]
    public async Task<ActionResult> RunJavSp()
    {
        if (!await _settings.GetBoolAsync("JavSP:Enabled"))
            return BadRequest(new { error = "JavSP 刮削未启用，请先在设置中开启。" });

        var movieDir = await _settings.GetAsync("MovieDirectory");
        var scanDirSetting = (await _settings.GetAsync("JavSP:ScanDirectory")) ?? movieDir;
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

        var proxyPort = (await _settings.GetAsync("JavSP:ProxyPort")) ?? "";
        var pythonPath = (await _settings.GetAsync("JavSP:PythonPath")) ?? "";
        var crawlers = (await _settings.GetAsync("JavSP:CrawlerSelection")) ?? "";
        var includeNoMetadata = await _settings.GetBoolAsync("ScanNoMetadataMovies", true);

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
