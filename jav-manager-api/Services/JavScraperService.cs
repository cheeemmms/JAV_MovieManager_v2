using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.Json;
using jav_manager_api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Serilog;

namespace jav_manager_api.Services;

/// <summary>
/// 调用 vendored JavSP 桥接脚本（bridge.py）对影片库做元数据刮削。
/// 以独立子进程运行（JavSP 有全局副作用，绝不能 in-process 引入），
/// 经环境变量 JAVSP_NETWORK_PROXY_SERVER 注入代理，刮削完成后复用现有
/// ScanFiles 入库管道。进度存于静态字典，供 GET 轮询（镜像 PreviewThumbnailService 范式）。
/// </summary>
public class JavScraperService
{
    // 静态进度表：跨请求轮询
    private static readonly ConcurrentDictionary<string, JavSpProgress> _progress = new();
    private static readonly object _runLock = new();
    private static bool _running;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IWebHostEnvironment _env;

    public JavScraperService(IServiceScopeFactory scopeFactory, IWebHostEnvironment env)
    {
        _scopeFactory = scopeFactory;
        _env = env;
    }

    public class JavSpProgress
    {
        public string Status { get; set; } = "idle"; // idle | running | done | failed
        public DateTime? StartedAt { get; set; }
        public DateTime? FinishedAt { get; set; }
        public int Total { get; set; }
        public int Ok { get; set; }
        public int Skipped { get; set; }
        public int Failed { get; set; }
        public string? Error { get; set; }
        public string? LastOutput { get; set; }
    }

    public JavSpProgress GetProgress()
    {
        return _progress.TryGetValue("javsp", out var p) ? p : new JavSpProgress();
    }

    public bool IsRunning => _running;

    public void RunAsync(JavSpRunConfig config)
    {
        lock (_runLock)
        {
            if (_running) return; // 已有任务在跑，避免进程风暴
            _running = true;
        }

        _progress["javsp"] = new JavSpProgress { Status = "running", StartedAt = DateTime.Now };

        _ = Task.Run(async () =>
        {
            try
            {
                await RunScrapeAsync(config);
            }
            catch (Exception ex)
            {
                Log.Error(ex, "JavSP scrape task crashed");
                var p = _progress["javsp"];
                p.Status = "failed";
                p.Error = ex.Message;
                p.FinishedAt = DateTime.Now;
            }
            finally
            {
                _running = false;
            }
        });
    }

    private async Task RunScrapeAsync(JavSpRunConfig config)
    {
        var javspDir = Path.Combine(_env.ContentRootPath, "Scraper", "JavSP");
        var pythonPath = !string.IsNullOrWhiteSpace(config.PythonPath)
            ? config.PythonPath
            : Path.Combine(javspDir, ".venv", "Scripts", "python.exe");

        if (!File.Exists(pythonPath))
        {
            var p = _progress["javsp"];
            p.Status = "failed";
            p.Error = $"Python 解释器未找到: {pythonPath}";
            p.FinishedAt = DateTime.Now;
            return;
        }

        var psi = new ProcessStartInfo
        {
            FileName = pythonPath,
            WorkingDirectory = javspDir,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };

        var args = new StringBuilder();
        args.Append($"\"{Path.Combine(javspDir, "bridge.py")}\"");
        args.Append($" --dir \"{config.ScanDirectory}\"");
        if (!string.IsNullOrWhiteSpace(config.ProxyPort))
            args.Append($" --proxy {config.ProxyPort}");
        if (!string.IsNullOrWhiteSpace(config.Crawlers))
            args.Append($" --crawlers {config.Crawlers}");
        psi.Arguments = args.ToString();

        // 代理注入：JavSP 抓取器在导入时固化 proxy，必须由调用方在子进程启动前经环境变量注入。
        if (!string.IsNullOrWhiteSpace(config.ProxyPort))
        {
            var proxyUrl = config.ProxyPort.Trim();
            if (!proxyUrl.StartsWith("http", StringComparison.OrdinalIgnoreCase))
                proxyUrl = $"http://127.0.0.1:{proxyUrl}";
            psi.EnvironmentVariables["JAVSP_NETWORK_PROXY_SERVER"] = proxyUrl;
        }

        var process = new Process { StartInfo = psi };
        try
        {
            process.Start();
            var stdoutTask = process.StandardOutput.ReadToEndAsync();
            var stderrTask = process.StandardError.ReadToEndAsync();
            await process.WaitForExitAsync();

            var output = await stdoutTask;
            var stderr = await stderrTask;

            var p = _progress["javsp"];
            p.LastOutput = output;

            if (process.ExitCode != 0)
            {
                p.Status = "failed";
                p.Error = $"bridge.py 退出码 {process.ExitCode}: {Truncate(stderr, 500)}";
                p.FinishedAt = DateTime.Now;
                return;
            }

            var summary = ParseBridgeResult(output);
            if (summary != null)
            {
                p.Total = summary.Total;
                p.Ok = summary.Ok;
                p.Skipped = summary.Skipped;
                p.Failed = summary.Failed;
            }

            // 刮削成功 → 复用现有 rescan 入库管道
            await TriggerRescanAsync(config);

            p.Status = "done";
            p.FinishedAt = DateTime.Now;
        }
        catch (Exception ex)
        {
            var p = _progress["javsp"];
            p.Status = "failed";
            p.Error = ex.Message;
            p.FinishedAt = DateTime.Now;
        }
    }

    private static BridgeResult? ParseBridgeResult(string output)
    {
        if (string.IsNullOrEmpty(output)) return null;
        const string marker = "***BRIDGE_RESULT***";
        var idx = output.LastIndexOf(marker, StringComparison.Ordinal);
        if (idx < 0) return null;
        var json = output.Substring(idx + marker.Length).Trim();
        try
        {
            return JsonSerializer.Deserialize<BridgeResult>(json);
        }
        catch
        {
            return null;
        }
    }

    private async Task TriggerRescanAsync(JavSpRunConfig config)
    {
        // 在后台任务中自建 scope，避免复用已被释放的请求 scope
        using var scope = _scopeFactory.CreateScope();
        var scanner = scope.ServiceProvider.GetRequiredService<FileScannerService>();
        var movieService = scope.ServiceProvider.GetRequiredService<MovieService>();

        var scanResult = scanner.ScanFiles(config.ScanDirectory, -1, config.IncludeNoMetadata);
        await movieService.InsertMoviesAsync(scanResult.Movies, config.ScrapeActorInfo, config.ForceUpdate);
        await movieService.DeleteNonExistentMoviesAsync(scanResult.AllImdbIds);
    }

    private static string Truncate(string s, int max)
    {
        return s.Length <= max ? s : s.Substring(0, max);
    }
}

public class JavSpRunConfig
{
    public string ScanDirectory { get; set; } = string.Empty;
    public string ProxyPort { get; set; } = string.Empty;
    public string PythonPath { get; set; } = string.Empty;
    public string Crawlers { get; set; } = string.Empty;
    public bool IncludeNoMetadata { get; set; } = true;
    public bool ScrapeActorInfo { get; set; }
    public bool ForceUpdate { get; set; }
}

public class BridgeResult
{
    public int Total { get; set; }
    public int Ok { get; set; }
    public int Skipped { get; set; }
    public int Failed { get; set; }
}
