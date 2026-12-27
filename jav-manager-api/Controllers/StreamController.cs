using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StreamController(
    StreamService _streamService,
    PreviewThumbnailService _previewService) : ControllerBase
{
    [HttpGet("{imdbId}")]
    public async Task<IActionResult> GetStream(string imdbId)
    {
        var (filePath, _) = await _streamService.ResolveAndHealVideoPathAsync(imdbId);
        if (filePath == null)
            return NotFound(new { error = "找不到视频文件，可能已被移动或盘符已变更", code = "VIDEO_NOT_FOUND" });

        var contentType = Path.GetExtension(filePath).ToLowerInvariant() switch
        {
            ".mkv" => "video/x-matroska",
            ".avi" => "video/x-msvideo",
            ".mov" => "video/quicktime",
            ".m4v" => "video/mp4",
            ".wmv" => "video/x-ms-wmv",
            ".ts" => "video/mp2t",
            ".webm" => "video/webm",
            ".flv" => "video/x-flv",
            ".mpg" or ".mpeg" => "video/mpeg",
            _ => "video/mp4",
        };

        var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        return new FileStreamResult(stream, contentType)
        {
            EnableRangeProcessing = true
        };
    }

    [HttpGet("{imdbId}/info")]
    public async Task<ActionResult> GetStreamInfo(string imdbId)
    {
        var info = await _streamService.GetStreamInfoAsync(imdbId);
        if (info == null)
            return NotFound(new { error = "找不到视频文件，可能已被移动或盘符已变更", code = "VIDEO_NOT_FOUND" });
        return Ok(info);
    }

    [HttpGet("{imdbId}/subtitle")]
    public IActionResult GetSubtitle(string imdbId)
    {
        var subtitle = _streamService.GetSubtitleContent(imdbId);
        if (subtitle == null) return NoContent();

        // GetSubtitleContent 已将 .srt / .ass 统一转换为 WebVTT 文本，
        // 一律以 text/vtt 输出（iOS 原生 <track> 强制要求该 MIME）。
        return File(subtitle.Value.Content, "text/vtt; charset=utf-8");
    }

    [HttpGet("{imdbId}/preview.vtt")]
    public async Task<IActionResult> GetPreviewVtt(string imdbId)
    {
        var (filePath, _) = await _streamService.ResolveAndHealVideoPathAsync(imdbId);
        if (filePath == null) return NoContent();

        var vttPath = _previewService.GetPreviewVttPath(filePath, imdbId);
        if (vttPath == null)
        {
            if (await _streamService.IsPreviewGenerationEnabledAsync())
            {
                // 提前拿到文件路径后交给单例 PreviewThumbnailService 后台生成，避免访问已释放的 Scoped DbContext
                var capturedPath = filePath;
                _ = Task.Run(() => _previewService.GeneratePreviewAsync(capturedPath, imdbId));
            }
            return NoContent();
        }
        var content = await System.IO.File.ReadAllTextAsync(vttPath);
        return Content(content, "text/vtt; charset=utf-8");
    }

    [HttpGet("{imdbId}/preview.jpg")]
    public IActionResult GetPreviewSprite(string imdbId)
    {
        var spritePath = _streamService.GetPreviewSpritePath(imdbId);
        if (spritePath == null) return NoContent();
        var stream = new FileStream(spritePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        return new FileStreamResult(stream, "image/jpeg");
    }

    [HttpGet("{imdbId}/preview-info")]
    public IActionResult GetPreviewInfo(string imdbId)
    {
        var info = _streamService.GetPreviewInfo(imdbId);
        if (info == null) return NoContent();
        return Ok(new { number = info.Value.Count, width = info.Value.Width, height = info.Value.Height, column = info.Value.Column });
    }

    [HttpGet("{imdbId}/preview-status")]
    public IActionResult GetPreviewStatus(string imdbId)
    {
        var progress = _streamService.GetPreviewProgress(imdbId);
        if (progress == null) return NoContent();
        return Ok(new { status = progress.Status, progress = progress.Progress, error = progress.Error });
    }
}
