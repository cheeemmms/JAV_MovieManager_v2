using System.Diagnostics;
using System.Text.Json;
using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Services.Toolbox;

public class ToolboxRecruitService(IServiceScopeFactory scopeFactory, ToolboxEngine engine)
{
    private readonly object _lock = new();
    private Process? _process;
    private string? _inputFile;
    private RecruitProgress _progress = new();
    private bool _stopRequested;

    public bool IsRunning
    {
        get
        {
            lock (_lock) return _progress.Status == "running";
        }
    }

    public RecruitProgress GetProgress()
    {
        lock (_lock)
        {
            return new RecruitProgress
            {
                Status = _progress.Status,
                StartedAt = _progress.StartedAt,
                FinishedAt = _progress.FinishedAt,
                Current = _progress.Current,
                Total = _progress.Total,
                CurrentStar = _progress.CurrentStar,
                NewCount = _progress.NewCount,
                Error = _progress.Error,
            };
        }
    }

    public void Start(string startDate, List<RecruitStarInput> stars, string proxy)
    {
        lock (_lock)
        {
            if (_progress.Status == "running")
                throw new InvalidOperationException("已有检查任务在运行。");
            _progress = new RecruitProgress
            {
                Status = "running",
                StartedAt = DateTime.Now,
                Total = stars.Count,
                CurrentStar = "",
                NewCount = 0,
                Error = "",
            };
            _stopRequested = false;
        }

        try
        {
            var payload = new
            {
                command = "newmovie_scan",
                stars = stars.Select(s => new { name = s.Name, id = s.JavbusId }).ToList(),
                startDate,
                proxy = ToolboxSettingsHelper.NormalizeProxy(proxy),
                headless = true,
                delayMin = 3,
                delayMax = 7,
            };
            var (process, inputFile) = engine.Start(payload);
            lock (_lock)
            {
                _process = process;
                _inputFile = inputFile;
            }
            _ = Task.Run(() => RunAsync(process));
        }
        catch (Exception ex)
        {
            lock (_lock)
            {
                _progress.Status = "failed";
                _progress.Error = ex.Message;
                _progress.FinishedAt = DateTime.Now;
            }
            throw;
        }
    }

    public void Stop()
    {
        Process? process;
        lock (_lock)
        {
            if (_progress.Status != "running") return;
            _stopRequested = true;
            process = _process;
        }
        ToolboxEngine.Kill(process);
    }

    private async Task RunAsync(Process process)
    {
        var results = new List<RecruitReleaseDto>();
        var error = string.Empty;
        var exitCode = -1;

        try
        {
            exitCode = await ToolboxEngine.StreamAsync(process, element =>
            {
                var type = element.TryGetProperty("type", out var t) ? t.GetString() : null;
                switch (type)
                {
                    case "progress":
                    {
                        var current = GetInt(element, "current");
                        var total = GetInt(element, "total");
                        var label = GetString(element, "label");
                        lock (_lock)
                        {
                            _progress.Current = current;
                            _progress.Total = total;
                            if (!string.IsNullOrEmpty(label)) _progress.CurrentStar = label;
                        }
                        break;
                    }
                    case "result":
                    {
                        var item = new RecruitReleaseDto
                        {
                            StarName = GetString(element, "starName"),
                            StarId = GetString(element, "starId"),
                            ImdbId = GetString(element, "imdbId"),
                            Title = GetString(element, "title"),
                            ReleaseDate = GetString(element, "releaseDate"),
                            Url = GetString(element, "url"),
                        };
                        results.Add(item);
                        lock (_lock)
                        {
                            _progress.NewCount = results.Count;
                        }
                        break;
                    }
                    case "error":
                    {
                        error = GetString(element, "message");
                        break;
                    }
                }
            }, _ => { });
        }
        catch (Exception ex)
        {
            error = ex.Message;
        }
        finally
        {
            try { process.Dispose(); } catch { /* ignore */ }
        }

        var stopped = false;
        lock (_lock)
        {
            stopped = _stopRequested;
            _process = null;
            _progress.FinishedAt = DateTime.Now;
        }

        if (!stopped && exitCode == 0 && string.IsNullOrEmpty(error))
        {
            try
            {
                await SaveResultsAsync(results);
                lock (_lock)
                {
                    _progress.Status = "done";
                    _progress.NewCount = results.Count;
                    _progress.Current = _progress.Total;
                }
            }
            catch (Exception ex)
            {
                lock (_lock)
                {
                    _progress.Status = "failed";
                    _progress.Error = ex.Message;
                }
            }
        }
        else
        {
            lock (_lock)
            {
                _progress.Status = stopped ? "stopped" : "failed";
                _progress.Error = stopped ? "" : (string.IsNullOrEmpty(error) ? $"引擎退出码 {exitCode}" : error);
            }
        }

        ToolboxEngine.TryDelete(_inputFile);
        _inputFile = null;
    }

    private async Task SaveResultsAsync(List<RecruitReleaseDto> results)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var settings = scope.ServiceProvider.GetRequiredService<SettingsStore>();

        var old = await db.RecruitScanResults.ToListAsync();
        if (old.Count > 0)
            db.RecruitScanResults.RemoveRange(old);

        var scannedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss");
        db.RecruitScanResults.AddRange(results.Select(r => new RecruitScanResult
        {
            StarName = r.StarName,
            StarId = r.StarId,
            ImdbId = r.ImdbId,
            Title = r.Title,
            ReleaseDate = r.ReleaseDate,
            Url = r.Url,
            ScannedAt = scannedAt,
        }));
        await db.SaveChangesAsync();

        await settings.SetManyAsync(new Dictionary<string, string>
        {
            [ToolboxSettingsHelper.RecruitLastRunKey] = DateTime.Now.ToString("yyyy-MM-dd"),
        });
    }

    private static string GetString(JsonElement element, string name) =>
        element.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String
            ? p.GetString() ?? ""
            : "";

    private static int GetInt(JsonElement element, string name) =>
        element.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number && p.TryGetInt32(out var v)
            ? v
            : 0;
}
