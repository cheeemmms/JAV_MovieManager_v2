using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class StreamController : ControllerBase
{
    private readonly StreamService _streamService;

    public StreamController(StreamService streamService)
    {
        _streamService = streamService;
    }

    [HttpGet("{imdbId}")]
    public IActionResult GetStream(string imdbId)
    {
        var filePath = _streamService.GetMovieFilePath(imdbId);
        if (filePath == null) return NotFound();

        var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        return new FileStreamResult(stream, "video/mp4")
        {
            EnableRangeProcessing = true
        };
    }

    [HttpGet("{imdbId}/info")]
    public async Task<ActionResult> GetStreamInfo(string imdbId)
    {
        var info = await _streamService.GetStreamInfoAsync(imdbId);
        if (info == null) return NotFound();
        return Ok(info);
    }

    [HttpGet("{imdbId}/subtitle")]
    public IActionResult GetSubtitle(string imdbId)
    {
        var subtitle = _streamService.GetSubtitleContent(imdbId);
        if (subtitle == null) return NoContent();

        var contentType = subtitle.Value.Extension switch
        {
            ".vtt" => "text/vtt; charset=utf-8",
            ".srt" => "text/plain; charset=utf-8",
            ".ass" => "text/plain; charset=utf-8",
            _ => "text/plain; charset=utf-8",
        };

        return File(subtitle.Value.Content, contentType);
    }

    [HttpGet("{imdbId}/preview.vtt")]
    public async Task<IActionResult> GetPreviewVtt(string imdbId)
    {
        var vttPath = _streamService.GetPreviewVttPath(imdbId);
        if (vttPath == null)
        {
            if (_streamService.IsPreviewGenerationEnabled())
                _ = _streamService.GeneratePreviewAsync(imdbId);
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
