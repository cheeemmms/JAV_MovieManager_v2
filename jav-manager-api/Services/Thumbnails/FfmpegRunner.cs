using System.Diagnostics;
using System.Text.RegularExpressions;
using Serilog;

namespace jav_manager_api.Services;

public static class FfmpegRunner
{
    public static async Task<bool> RunFfmpegAsync(
        string ffmpegPath, string inputPath, string vfFilter, string outputPath,
        string imdbId, double totalDuration, string? hwMethod, Action<double>? onProgress = null)
    {
        var hwAccel = hwMethod != null ? $"-hwaccel {hwMethod} " : "";
        var args = $"{hwAccel}-y -i \"{inputPath}\" -vf \"{vfFilter}\" -q:v 5 -an -progress pipe:1 -nostats \"{outputPath}\"";
        var msRegex = new Regex(@"^out_time_ms=(\d+)", RegexOptions.Compiled);

        using var process = new Process
        {
            StartInfo = new ProcessStartInfo
            {
                FileName = ffmpegPath,
                Arguments = args,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            }
        };

        process.Start();
        var stderrTask = process.StandardError.ReadToEndAsync();

        if (onProgress != null)
        {
            string? line;
            while ((line = await process.StandardOutput.ReadLineAsync()) != null)
            {
                var match = msRegex.Match(line);
                if (match.Success && long.TryParse(match.Groups[1].Value, out var us))
                {
                    var seconds = us / 1_000_000.0;
                    var pct = Math.Min(99.9, seconds / totalDuration * 100.0);
                    onProgress(Math.Round(pct, 1));
                }
            }
        }
        else
        {
            _ = await process.StandardOutput.ReadToEndAsync();
        }

        await process.WaitForExitAsync();
        var stderr = await stderrTask;

        if (process.ExitCode != 0)
        {
            Log.Warning("FFmpeg failed for {ImdbId} (exit {Code}, hw={Method}): {Error}",
                imdbId, process.ExitCode, hwMethod ?? "cpu", stderr[..Math.Min(stderr.Length, 500)]);
            return false;
        }

        return true;
    }

    public static async Task<bool> ExtractSingleFrameAsync(
        string ffmpegPath, string inputPath, string outputPath, double seekSeconds, string imdbId)
    {
        var ss = seekSeconds > 0
            ? $"-ss {seekSeconds.ToString("0.###", System.Globalization.CultureInfo.InvariantCulture)} "
            : "";
        var args = $"{ss}-y -i \"{inputPath}\" -frames:v 1 -q:v 3 -vf scale=600:-2 -an \"{outputPath}\"";

        try
        {
            using var process = new Process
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
            var stderrTask = process.StandardError.ReadToEndAsync();
            await process.WaitForExitAsync();
            var stderr = await stderrTask;

            if (process.ExitCode != 0)
            {
                Log.Warning("First-frame ffmpeg failed for {ImdbId} (exit {Code}): {Error}",
                    imdbId, process.ExitCode, stderr[..Math.Min(stderr.Length, 300)]);
                return false;
            }
            return true;
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "First-frame extraction error for {ImdbId}", imdbId);
            return false;
        }
    }

    public static double GetVideoDuration(string filePath, string ffmpegPath)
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
            using var process = new Process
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

            return double.TryParse(output, System.Globalization.NumberStyles.Any,
                System.Globalization.CultureInfo.InvariantCulture, out var duration) ? duration : 0;
        }
        catch
        {
            return 0;
        }
    }

    public static string? FindFfmpeg()
    {
        var appLocalPaths = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "ffmpeg.exe"),
            Path.Combine(AppContext.BaseDirectory, "ffmpeg", "bin", "ffmpeg.exe"),
            Path.Combine(AppContext.BaseDirectory, "ffmpeg", "ffmpeg.exe"),
        };
        foreach (var p in appLocalPaths)
            if (File.Exists(p)) return p;

        var pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
        var fromPath = pathEnv.Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries)
            .Select(p => p.Trim().Trim('"'))
            .Where(p => !string.IsNullOrEmpty(p))
            .Select(p => Path.Combine(p, "ffmpeg.exe"))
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
}
