using System.Diagnostics;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;

namespace jav_manager_api.Services.Toolbox;

public class ToolboxEngine(IWebHostEnvironment env)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    public string JavspDir => Path.Combine(env.ContentRootPath, "Scraper", "JavSP");
    public string EngineScript => Path.Combine(env.ContentRootPath, "Scraper", "Engine", "engine.py");
    public string PythonPath => Path.Combine(JavspDir, ".venv", "Scripts", "python.exe");

    public (Process Process, string InputFile) Start(object payload)
    {
        if (!File.Exists(PythonPath))
            throw new FileNotFoundException($"内置 Python 运行环境不存在: {PythonPath}");
        if (!File.Exists(EngineScript))
            throw new FileNotFoundException($"抓取引擎脚本不存在: {EngineScript}");

        var inputFile = Path.Combine(Path.GetTempPath(), $"javm_engine_{Guid.NewGuid():N}.json");
        File.WriteAllText(inputFile, JsonSerializer.Serialize(payload, JsonOptions), new UTF8Encoding(false));

        var psi = new ProcessStartInfo
        {
            FileName = PythonPath,
            WorkingDirectory = JavspDir,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8,
        };
        psi.ArgumentList.Add(EngineScript);
        psi.ArgumentList.Add("--input");
        psi.ArgumentList.Add(inputFile);
        psi.Environment["PYTHONIOENCODING"] = "utf-8";
        psi.Environment["PYTHONUTF8"] = "1";
        psi.Environment["TQDM_DISABLE"] = "1";

        var process = new Process { StartInfo = psi };
        try
        {
            process.Start();
            return (process, inputFile);
        }
        catch
        {
            TryDelete(inputFile);
            process.Dispose();
            throw;
        }
    }

    public static async Task<int> StreamAsync(Process process, Action<JsonElement> onEvent, Action<string> onLogLine)
    {
        var stdoutTask = Task.Run(async () =>
        {
            string? line;
            while ((line = await process.StandardOutput.ReadLineAsync()) != null)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                try
                {
                    using var doc = JsonDocument.Parse(line);
                    onEvent(doc.RootElement.Clone());
                }
                catch
                {
                    onLogLine(line);
                }
            }
        });

        var stderrTask = Task.Run(async () =>
        {
            string? line;
            while ((line = await process.StandardError.ReadLineAsync()) != null)
            {
                if (!string.IsNullOrWhiteSpace(line)) onLogLine(line);
            }
        });

        await Task.WhenAll(stdoutTask, stderrTask);
        await process.WaitForExitAsync();
        return process.ExitCode;
    }

    public static void Kill(Process? process)
    {
        try
        {
            if (process != null && !process.HasExited)
                process.Kill(entireProcessTree: true);
        }
        catch
        {
            // ignore
        }
    }

    public static void TryDelete(string? path)
    {
        if (string.IsNullOrEmpty(path)) return;
        try { if (File.Exists(path)) File.Delete(path); } catch { /* ignore */ }
    }
}
