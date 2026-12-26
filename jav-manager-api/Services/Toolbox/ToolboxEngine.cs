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

    private readonly object _runtimeLock = new();
    private bool _runtimeVerified;

    public string ScraperDir => Path.Combine(env.ContentRootPath, "Scraper");
    public string JavspDir => Path.Combine(ScraperDir, "JavSP");
    public string EngineScript => Path.Combine(ScraperDir, "Engine", "engine.py");
    public string PythonRuntimeDir => Path.Combine(ScraperDir, "Runtime", "python");
    public string PythonPath => Path.Combine(PythonRuntimeDir, "python.exe");

    public (Process Process, string InputFile) Start(object payload)
    {
        EnsureRuntime();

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
        psi.Environment.Remove("PYTHONHOME");
        psi.Environment.Remove("PYTHONPATH");
        psi.Environment["PYTHONNOUSERSITE"] = "1";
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

    private void EnsureRuntime()
    {
        if (!File.Exists(PythonPath))
            throw new FileNotFoundException($"内置便携 Python 运行环境不存在: {PythonPath}。请重新运行 build.ps1 或 Scraper/prepare-runtime.ps1 生成运行时。");
        if (!File.Exists(EngineScript))
            throw new FileNotFoundException($"抓取引擎脚本不存在: {EngineScript}");

        if (_runtimeVerified) return;
        lock (_runtimeLock)
        {
            if (_runtimeVerified) return;

            const string smokeCode =
                "import sys, lxml, PIL, cryptography, yaml, bs4, arrow, win32crypt, playwright.sync_api; " +
                "from lxml.html.clean import Cleaner; " +
                "assert getattr(sys, 'base_prefix', '') == sys.prefix, f'非便携运行时: base_prefix={sys.base_prefix}, prefix={sys.prefix}'";

            var psi = new ProcessStartInfo
            {
                FileName = PythonPath,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
            };
            psi.ArgumentList.Add("-c");
            psi.ArgumentList.Add(smokeCode);
            psi.Environment.Remove("PYTHONHOME");
            psi.Environment.Remove("PYTHONPATH");
            psi.Environment["PYTHONNOUSERSITE"] = "1";
            psi.Environment["PYTHONUTF8"] = "1";

            using var process = Process.Start(psi)
                ?? throw new InvalidOperationException($"无法启动内置便携 Python 运行时: {PythonPath}");
            var stdoutTask = process.StandardOutput.ReadToEndAsync();
            var stderrTask = process.StandardError.ReadToEndAsync();
            if (!process.WaitForExit(15000))
            {
                Kill(process);
                throw new InvalidOperationException("内置便携 Python 运行时自检超时。请重新运行 build.ps1 或 Scraper/prepare-runtime.ps1。");
            }
            Task.WaitAll(stdoutTask, stderrTask);
            if (process.ExitCode != 0)
            {
                var detail = stderrTask.Result.Trim();
                throw new InvalidOperationException(
                    $"内置便携 Python 运行时自检失败 (退出码 {process.ExitCode})。请重新运行 build.ps1 或 Scraper/prepare-runtime.ps1 生成运行时。" +
                    (string.IsNullOrEmpty(detail) ? "" : $"\n{detail}"));
            }
            _runtimeVerified = true;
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
