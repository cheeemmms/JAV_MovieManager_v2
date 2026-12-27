using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ImageController(
    AppDbContext _context,
    PreviewThumbnailService _previewService,
    SettingsStore _settings) : ControllerBase
{

    [HttpGet("poster/{imdbId}")]
    public async Task<IActionResult> GetPoster(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null)
            return NoContent();

        var posterPath = ResolveCompanionImage(movie, movie.PosterFileLocation, "poster");
        if (!string.IsNullOrEmpty(posterPath))
        {
            if (!string.Equals(movie.PosterFileLocation, posterPath, StringComparison.OrdinalIgnoreCase))
            {
                movie.PosterFileLocation = posterPath;
                await _context.SaveChangesAsync();
            }
            return ServeImage(posterPath);
        }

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
        if (movie == null)
            return NoContent();

        var fanartPath = ResolveCompanionImage(movie, movie.FanArtLocation, "fanart");
        if (string.IsNullOrEmpty(fanartPath))
            return NoContent();

        if (!string.Equals(movie.FanArtLocation, fanartPath, StringComparison.OrdinalIgnoreCase))
        {
            movie.FanArtLocation = fanartPath;
            await _context.SaveChangesAsync();
        }
        return ServeImage(fanartPath);
    }

    private static string? ResolveCompanionImage(Movie movie, string? storedPath, string kind)
    {
        if (!string.IsNullOrEmpty(storedPath) && System.IO.File.Exists(storedPath))
            return storedPath;

        var dir = ResolveMovieDirectory(movie, storedPath);
        if (string.IsNullOrEmpty(dir))
            return null;

        var exactNames = new[]
        {
            $"{kind}.jpg",
            $"{kind}.jpeg",
            $"{kind}.png",
            $"{kind}.webp",
            $"{movie.ImdbId}-{kind}.jpg",
            $"movie-{kind}.jpg",
        };
        foreach (var name in exactNames)
        {
            var candidate = Path.Combine(dir, name);
            if (System.IO.File.Exists(candidate))
                return candidate;
        }

        return Directory.EnumerateFiles(dir)
            .Where(f => ImageExtensions.Contains(Path.GetExtension(f), StringComparer.OrdinalIgnoreCase))
            .FirstOrDefault(f => Path.GetFileName(f).Contains(kind, StringComparison.OrdinalIgnoreCase));
    }

    private static string? ResolveMovieDirectory(Movie movie, string? storedPath)
    {
        var firstVideo = movie.MovieLocation
            .Split('|', StringSplitOptions.RemoveEmptyEntries)
            .FirstOrDefault();
        if (!string.IsNullOrEmpty(firstVideo))
        {
            var videoDir = Path.GetDirectoryName(firstVideo);
            if (!string.IsNullOrEmpty(videoDir) && Directory.Exists(videoDir))
                return videoDir;
        }

        if (!string.IsNullOrEmpty(storedPath))
        {
            var imageDir = Path.GetDirectoryName(storedPath);
            if (!string.IsNullOrEmpty(imageDir) && Directory.Exists(imageDir))
                return imageDir;
        }
        return null;
    }

    private static readonly string[] ImageExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
    private static readonly string[] ActorImageExtensions = [".jpg", ".jpeg", ".png", ".webp"];

    [HttpGet("actor/{name}")]
    public async Task<IActionResult> GetActorPhoto(string name)
    {
        if (string.IsNullOrWhiteSpace(name) ||
            name.Contains("..", StringComparison.Ordinal) ||
            name.Contains('/') ||
            name.Contains('\\'))
        {
            return BadRequest();
        }

        var photoDir = FileScannerService.NormalizeDirectoryPath(await _settings.GetAsync("ActorPhotoDirectory"));
        if (string.IsNullOrEmpty(photoDir) || !Directory.Exists(photoDir))
            return NoContent();

        var safeName = Path.GetFileName(name);
        foreach (var ext in ActorImageExtensions)
        {
            var candidate = Path.Combine(photoDir, safeName + ext);
            if (System.IO.File.Exists(candidate))
                return ServeImage(candidate);
        }
        return NoContent();
    }

    private IActionResult ServeImage(string filePath)
    {
        if (!System.IO.File.Exists(filePath))
            return NoContent();

        var ext = Path.GetExtension(filePath).ToLowerInvariant();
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
