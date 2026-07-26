using jav_manager_api.Data;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ImageController : ControllerBase
{
    private readonly AppDbContext _context;
    private readonly PreviewThumbnailService _previewService;

    public ImageController(AppDbContext context, PreviewThumbnailService previewService)
    {
        _context = context;
        _previewService = previewService;
    }

    [HttpGet("poster/{imdbId}")]
    public async Task<IActionResult> GetPoster(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null)
            return NoContent();

        if (!string.IsNullOrEmpty(movie.PosterFileLocation) && System.IO.File.Exists(movie.PosterFileLocation))
            return ServeImage(movie.PosterFileLocation);

        // 无封面的无 NFO 影片（如 FC2）：懒加载首帧作为封面
        if (!movie.HasNfo && !string.IsNullOrEmpty(movie.MovieLocation))
        {
            var firstFile = movie.MovieLocation
                .Split('|', StringSplitOptions.RemoveEmptyEntries)
                .FirstOrDefault();
            if (!string.IsNullOrEmpty(firstFile))
            {
                var framePath = await _previewService.GetOrCreateFirstFrameAsync(firstFile, imdbId);
                if (!string.IsNullOrEmpty(framePath))
                    return ServeImage(framePath);
            }
        }

        return NoContent();
    }

    [HttpGet("fanart/{imdbId}")]
    public async Task<IActionResult> GetFanArt(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null || string.IsNullOrEmpty(movie.FanArtLocation))
            return NoContent();

        return ServeImage(movie.FanArtLocation);
    }

    [HttpGet("actor/{name}")]
    public async Task<IActionResult> GetActorPhoto(string name)
    {
        var setting = await _context.UserSettings
            .FirstOrDefaultAsync(s => s.Key == "ActorPhotoDirectory");
        if (setting == null || string.IsNullOrEmpty(setting.Value))
            return NoContent();

        var filePath = Path.Combine(setting.Value, $"{name}.jpg");
        if (!System.IO.File.Exists(filePath))
        {
            filePath = Path.Combine(setting.Value, $"{name}.png");
        }
        return ServeImage(filePath);
    }

    private IActionResult ServeImage(string filePath)
    {
        if (!System.IO.File.Exists(filePath))
            return NoContent();

        var ext = Path.GetExtension(filePath).ToLower();
        var contentType = ext switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".gif" => "image/gif",
            ".webp" => "image/webp",
            _ => "application/octet-stream"
        };

        var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        return new FileStreamResult(stream, contentType);
    }
}
