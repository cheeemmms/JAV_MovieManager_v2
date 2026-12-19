using jav_manager_api.Data;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Services;

public class StreamService(
    AppDbContext _context,
    PreviewThumbnailService _previewService,
    SettingsStore _settings)
{

    public async Task<StreamInfo?> GetStreamInfoAsync(string imdbId)
    {
        var movie = await _context.Movies.FirstOrDefaultAsync(m => m.ImdbId == imdbId);
        if (movie == null) return null;

        var firstLocation = movie.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        if (firstLocation == null || !File.Exists(firstLocation)) return null;

        return new StreamInfo
        {
            ImdbId = movie.ImdbId,
            FilePath = firstLocation,
            FileSize = new FileInfo(firstLocation).Length,
        };
    }

    public string? GetMovieFilePath(string imdbId)
    {
        var movie = _context.Movies.FirstOrDefault(m => m.ImdbId == imdbId);
        if (movie == null) return null;

        var path = movie.MovieLocation.Split('|', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
        return path != null && File.Exists(path) ? path : null;
    }

    public (byte[] Content, string Extension)? GetSubtitleContent(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        if (filePath == null) return null;

        var directory = Path.GetDirectoryName(filePath);
        if (directory == null) return null;

        var movieFileName = Path.GetFileNameWithoutExtension(filePath);
        foreach (var ext in new[] { ".vtt", ".srt", ".ass" })
        {
            var subtitlePath = Path.Combine(directory, movieFileName + ext);
            if (!File.Exists(subtitlePath)) continue;

            var rawBytes = File.ReadAllBytes(subtitlePath);
            var encoding = SubtitleConverter.DetectEncoding(rawBytes);
            var text = encoding != null && encoding != System.Text.Encoding.UTF8
                ? System.Text.Encoding.UTF8.GetString(System.Text.Encoding.Convert(encoding, System.Text.Encoding.UTF8, rawBytes))
                : System.Text.Encoding.UTF8.GetString(rawBytes);

            if (ext == ".srt") text = SubtitleConverter.ConvertSrtToVtt(text);
            else if (ext == ".ass") text = SubtitleConverter.ConvertAssToVtt(text);

            return (System.Text.Encoding.UTF8.GetBytes(text), ".vtt");
        }

        return null;
    }

    public string? GetPreviewVttPath(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetPreviewVttPath(filePath, imdbId);
    }

    public string? GetPreviewSpritePath(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetSpritePath(filePath, imdbId);
    }

    public (int Count, int Width, int Height, int Column)? GetPreviewInfo(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetPreviewInfo(filePath, imdbId);
    }

    public async Task<string?> GeneratePreviewAsync(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : await _previewService.GeneratePreviewAsync(filePath, imdbId);
    }

    public async Task<bool> IsPreviewGenerationEnabledAsync()
    {
        return await _settings.GetAsync("PreviewGenerationEnabled") != "false";
    }

    public PreviewThumbnailService.PreviewProgress? GetPreviewProgress(string imdbId)
    {
        var filePath = GetMovieFilePath(imdbId);
        return filePath == null ? null : _previewService.GetProgress(imdbId);
    }
}

public class StreamInfo
{
    public string ImdbId { get; set; } = string.Empty;
    public string FilePath { get; set; } = string.Empty;
    public long FileSize { get; set; }
}
