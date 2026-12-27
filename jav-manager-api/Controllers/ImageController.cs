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
    private static readonly string[] ActorImageExtensions = [".jpg", ".jpeg", ".png", ".webp"];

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

        // 无封面的无 NFO 影片（如 FC2 / 本地视频）：懒加载首帧作为封面
        if (!movie.HasNfo && !string.IsNullOrEmpty(movie.MovieLocation))
        {
            var firstFile = ResolveExistingVideoFile(movie);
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

    private static string? ResolveExistingVideoFile(Movie movie)
    {
        var segments = movie.MovieLocation
            .Split('|', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim().Trim('"', '\''))
            .Where(s => !string.IsNullOrWhiteSpace(s));

        foreach (var seg in segments)
        {
            if (System.IO.File.Exists(seg)) return seg;
            var relocated = FileScannerService.TryRelocatePathAcrossDrives(seg, expectDirectory: false);
            if (relocated != null) return relocated;
        }
        return null;
    }

    private static string? ResolveCompanionImage(Movie movie, string? storedPath, string kind)
    {
        if (!string.IsNullOrEmpty(storedPath))
        {
            if (System.IO.File.Exists(storedPath)) return storedPath;
            var relocatedImg = FileScannerService.TryRelocatePathAcrossDrives(storedPath, expectDirectory: false);
            if (relocatedImg != null) return relocatedImg;
        }

        var (dir, videoStem) = ResolveMovieDirectoryAndStem(movie, storedPath);
        if (string.IsNullOrEmpty(dir))
            return null;

        return FileScannerService.ResolveCompanionImageInDir(dir, movie.ImdbId, videoStem, videoStem, kind);
    }

    private static (string? Dir, string? VideoStem) ResolveMovieDirectoryAndStem(Movie movie, string? storedPath)
    {
        var segments = movie.MovieLocation
            .Split('|', StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim().Trim('"', '\''))
            .Where(s => !string.IsNullOrWhiteSpace(s));

        foreach (var seg in segments)
        {
            var videoDir = Path.GetDirectoryName(seg);
            if (!string.IsNullOrEmpty(videoDir) && Directory.Exists(videoDir))
                return (videoDir, Path.GetFileNameWithoutExtension(seg));

            var relocated = FileScannerService.TryRelocatePathAcrossDrives(seg, expectDirectory: false);
            if (relocated != null)
                return (Path.GetDirectoryName(relocated), Path.GetFileNameWithoutExtension(relocated));
        }

        if (!string.IsNullOrEmpty(storedPath))
        {
            var imageDir = Path.GetDirectoryName(storedPath);
            if (!string.IsNullOrEmpty(imageDir) && Directory.Exists(imageDir))
                return (imageDir, null);
        }
        return (null, null);
    }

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
