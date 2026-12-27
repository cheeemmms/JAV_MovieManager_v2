using System.IO;
using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using jav_manager_api.Services.Toolbox;
using Microsoft.AspNetCore.Mvc;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/toolbox/javsp")]
public class ToolboxJavspController(
    SettingsStore _settings,
    ToolboxJavspService _service,
    FileScannerService _scanner) : ControllerBase
{
    [HttpGet("settings")]
    public async Task<ActionResult<ToolboxJavspSettings>> GetSettings()
    {
        return Ok(await ToolboxSettingsHelper.LoadJavspAsync(_settings));
    }

    [HttpPut("settings")]
    public async Task<ActionResult<ToolboxJavspSettings>> SaveSettings([FromBody] ToolboxJavspSettings settings)
    {
        settings.ProxyUrl = ToolboxSettingsHelper.NormalizeProxy(settings.ProxyUrl);
        settings.TimeoutSeconds = Math.Clamp(settings.TimeoutSeconds, 1, 120);
        settings.Retry = Math.Clamp(settings.Retry, 0, 10);
        settings.SleepSeconds = Math.Clamp(settings.SleepSeconds, 0, 60);
        settings.NormalCrawlers = CleanList(settings.NormalCrawlers);
        settings.Fc2Crawlers = CleanList(settings.Fc2Crawlers);
        settings.CidCrawlers = CleanList(settings.CidCrawlers);
        if (settings.NormalCrawlers.Count == 0)
            return BadRequest(new { error = "普通影片至少选择一个抓取源。" });
        if (settings.Fc2Crawlers.Count == 0)
            return BadRequest(new { error = "FC2 至少选择一个抓取源。" });
        if (settings.CidCrawlers.Count == 0)
            return BadRequest(new { error = "CID 至少选择一个抓取源。" });

        await ToolboxSettingsHelper.SaveJavspAsync(_settings, settings);
        return Ok(settings);
    }

    private static List<string> CleanList(List<string>? values) =>
        (values ?? new())
            .Select(v => (v ?? "").Trim())
            .Where(v => v.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    [HttpPost("preview")]
    public ActionResult<JavspPreviewResponse> Preview([FromBody] JavspPreviewRequest request)
    {
        var directory = FileScannerService.NormalizeDirectoryPath(request.Directory);
        if (string.IsNullOrWhiteSpace(directory) || !Directory.Exists(directory))
            return BadRequest(new { error = "目录不存在。" });

        var result = _scanner.ScanFiles(directory, -1, true);
        return Ok(new JavspPreviewResponse
        {
            Total = result.Movies.Count,
            MissingNfo = result.Movies.Count(m => !m.HasNfo),
        });
    }

    [HttpPost("run")]
    public async Task<ActionResult> Run([FromBody] JavspRunRequest request)
    {
        var directory = FileScannerService.NormalizeDirectoryPath(request.Directory);
        if (string.IsNullOrWhiteSpace(directory) || !Directory.Exists(directory))
            return BadRequest(new { error = "目录不存在，请检查路径。" });
        if (_service.IsRunning)
            return Conflict(new { error = "已有刮削任务在运行。" });

        try
        {
            await _service.StartAsync(directory, request.Force);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            return BadRequest(new { error = ex.Message });
        }

        return Accepted(new { status = "started" });
    }

    [HttpPost("stop")]
    public ActionResult Stop()
    {
        _service.Stop();
        return Ok(new { success = true });
    }

    [HttpGet("state")]
    public ActionResult<JavspStateResponse> GetState([FromQuery] long afterLog = 0)
    {
        return Ok(_service.GetState(afterLog));
    }
}
