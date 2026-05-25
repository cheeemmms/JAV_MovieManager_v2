using System.Diagnostics;
using Serilog;

namespace jav_manager_api.Services;

public class PreviewThumbnailService
{
    private static readonly SemaphoreSlim _genSemaphore = new(1, 1);

    public string? GetPreviewVttPath(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var vttPath = Path.Combine(dir, $"{imdbId}-thumbnails.vtt");
        var spritePath = Path.Combine(dir, $"{imdbId}-sprite.jpg");

        if (File.Exists(vttPath) && File.Exists(spritePath) && HasValidVttFormat(vttPath))
            return vttPath;

        return null;
    }

    private static bool HasValidVttFormat(string vttPath)
    {
        try
        {
            var lines = File.ReadAllLines(vttPath);
            for (var i = 3; i < lines.Length; i++)
            {
                var line = lines[i].Trim();
                if (string.IsNullOrEmpty(line)) continue;
                if (line.Contains("-->")) continue;
                return line.StartsWith("/api/");
            }
        }
        catch
        {
            return false;
        }
        return false;
    }

    public string? GetSpritePath(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var path = Path.Combine(dir, $"{imdbId}-sprite.jpg");
        return File.Exists(path) ? path : null;
    }

    public (int Count, int Width, int Height, int Column)? GetPreviewInfo(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var vttPath = Path.Combine(dir, $"{imdbId}-thumbnails.vtt");
        var spritePath = Path.Combine(dir, $"{imdbId}-sprite.jpg");

        if (!File.Exists(vttPath) || !File.Exists(spritePath) || !HasValidVttFormat(vttPath))
            return null;

        var count = CountVttEntries(vttPath);
        return (count, 160, 90, 10);
    }

    private static int CountVttEntries(string vttPath)
    {
        var count = 0;
        foreach (var line in File.ReadLines(vttPath))
        {
            if (line.Contains("#xywh=")) count++;
        }
        return count;
    }

    public async Task<string?> GeneratePreviewAsync(string movieFilePath, string imdbId)
    {
        var dir = GetPreviewDir(movieFilePath);
        var vttPath = Path.Combine(dir, $"{imdbId}-thumbnails.vtt");
        var spritePath = Path.Combine(dir, $"{imdbId}-sprite.jpg");

        if (File.Exists(vttPath) && File.Exists(spritePath) && HasValidVttFormat(vttPath))
            return vttPath;

        var ffmpegPath = FindFfmpeg();
        if (ffmpegPath == null)
        {
            Log.Debug("FFmpeg not found, skipping preview generation for {ImdbId}", imdbId);
            return null;
        }

        if (!Directory.Exists(dir))
            Directory.CreateDirectory(dir);

        var acquired = await _genSemaphore.WaitAsync(TimeSpan.FromMinutes(5));
        if (!acquired)
        {
            Log.Warning("Preview generation timeout waiting for lock for {ImdbId}", imdbId);
            return null;
        }

        try
        {
            if (File.Exists(vttPath) && File.Exists(spritePath) && HasValidVttFormat(vttPath))
                return vttPath;

            var interval = 10;
            var thumbWidth = 160;
            var thumbHeight = 90;
            var columns = 10;
            var duration = GetVideoDuration(movieFilePath, ffmpegPath);
            if (duration <= 0)
            {
                Log.Warning("Could not determine video duration for {ImdbId}", imdbId);
                return null;
            }
            var count = (int)Math.Ceiling(duration / interval);
            var rows = (int)Math.Ceiling((double)count / columns);

            if (!File.Exists(spritePath))
            {
                var tileFilter = $"fps=1/{interval},scale={thumbWidth}:{thumbHeight},tile={columns}x{rows}";
                var args = $"-y -i \"{movieFilePath}\" -vf \"{tileFilter}\" -q:v 5 -an \"{spritePath}\"";

                Log.Debug("Generating preview sprite for {ImdbId}: {Count} thumbs, {Cols}x{Rows} tile", imdbId, count, columns, rows);

                var process = new Process
                {
                    StartInfo = new ProcessStartInfo
                    {
                        FileName = ffmpegPath,
                        Arguments = args,
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        RedirectStandardError = true,
                    }
                };

                process.Start();
                var stderr = await process.StandardError.ReadToEndAsync();
                await process.WaitForExitAsync();

                if (process.ExitCode != 0 || !File.Exists(spritePath))
                {
                    Log.Warning("FFmpeg failed for {ImdbId} (exit {Code}): {Error}", imdbId, process.ExitCode, stderr[..Math.Min(stderr.Length, 500)]);
                    return null;
                }

                Log.Information("Preview sprite generated for {ImdbId}: {Count} thumbs, {Size}KB", imdbId, count, new FileInfo(spritePath).Length / 1024);
            }

            GenerateThumbnailVtt(vttPath, imdbId, duration, interval, thumbWidth, thumbHeight, columns, count);
            return vttPath;
        }
        catch (Exception ex)
        {
            Log.Error(ex, "Error generating preview for {ImdbId}", imdbId);
            return null;
        }
        finally
        {
            _genSemaphore.Release();
        }
    }

    private static void GenerateThumbnailVtt(string vttPath, string imdbId, double duration,
        int interval, int thumbWidth, int thumbHeight, int columns, int count)
    {
        var spriteUrl = $"/api/stream/{imdbId}/preview.jpg";
        var sb = new System.Text.StringBuilder();
        sb.AppendLine("WEBVTT");
        sb.AppendLine();

        for (var i = 0; i < count; i++)
        {
            var startTime = TimeSpan.FromSeconds(i * interval);
            var endSeconds = Math.Min((i + 1) * interval, duration);
            var endTime = TimeSpan.FromSeconds(endSeconds);
            var col = i % columns;
            var row = i / columns;
            var x = col * thumbWidth;
            var y = row * thumbHeight;

            sb.AppendLine($"{startTime:hh\\:mm\\:ss\\.fff} --> {endTime:hh\\:mm\\:ss\\.fff}");
            sb.AppendLine($"{spriteUrl}#xywh={x},{y},{thumbWidth},{thumbHeight}");
            sb.AppendLine();
        }

        File.WriteAllText(vttPath, sb.ToString(), System.Text.Encoding.UTF8);
    }

    private static double GetVideoDuration(string filePath, string ffmpegPath)
    {
        var ffDir = Path.GetDirectoryName(ffmpegPath);
        var ffprobePath = ffDir != null ? Path.Combine(ffDir, "ffprobe.exe") : null;

        if (ffprobePath == null || !File.Exists(ffprobePath))
            ffprobePath = ffmpegPath.Replace("ffmpeg.exe", "ffprobe.exe", StringComparison.OrdinalIgnoreCase);

        if (!File.Exists(ffprobePath))
            return 0;

        var args = $"-v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 \"{filePath}\"";

        try
        {
            var process = new Process
            {
                StartInfo = new ProcessStartInfo
                {
                    FileName = ffprobePath,
                    Arguments = args,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                }
            };
            process.Start();
            var output = process.StandardOutput.ReadToEnd().Trim();
            process.WaitForExit(5000);

            if (double.TryParse(output, System.Globalization.NumberStyles.Any,
                    System.Globalization.CultureInfo.InvariantCulture, out var duration))
                return duration;

            return 0;
        }
        catch
        {
            return 0;
        }
    }

    private static string? FindFfmpeg()
    {
        var pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
        var fromPath = pathEnv.Split(Path.PathSeparator)
            .Select(p => Path.Combine(p.Trim(), "ffmpeg.exe"))
            .FirstOrDefault(File.Exists);
        if (fromPath != null) return fromPath;

        var commonPaths = new[]
        {
            @"C:\ffmpeg\bin\ffmpeg.exe",
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"ffmpeg\bin\ffmpeg.exe"),
        };

        foreach (var p in commonPaths)
            if (File.Exists(p)) return p;

        foreach (var drive in DriveInfo.GetDrives())
        {
            try
            {
                var portableDir = Path.Combine(drive.RootDirectory.FullName, "Software_Portabal");
                if (!Directory.Exists(portableDir)) continue;
                foreach (var subDir in Directory.GetDirectories(portableDir, "ffmpeg*", SearchOption.TopDirectoryOnly))
                {
                    var exe = Path.Combine(subDir, "bin", "ffmpeg.exe");
                    if (File.Exists(exe)) return exe;
                }
            }
            catch
            {
                // skip inaccessible drives
            }
        }

        return null;
    }

    private static string GetPreviewDir(string movieFilePath)
    {
        var dir = Path.GetDirectoryName(movieFilePath) ?? "";
        return Path.Combine(dir, ".preview");
    }
}
