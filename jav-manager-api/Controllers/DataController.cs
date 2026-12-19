using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using jav_manager_api.Services.Toolbox;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/data")]
public class DataController(AppDbContext _context, SettingsStore _settings) : ControllerBase
{
    private const string BackupFormat = "jav-manager-backup";
    private const int BackupSchemaVersion = 1;

    private static bool IsExcludedSettingKey(string key) =>
        key.Equals("AccessPassword", StringComparison.OrdinalIgnoreCase) ||
        key.StartsWith("JavSP:", StringComparison.OrdinalIgnoreCase) ||
        key.StartsWith("Toolbox:", StringComparison.OrdinalIgnoreCase);

    [HttpGet("export")]
    public async Task<ActionResult<BackupPayload>> Export()
    {
        var allSettings = await _settings.GetAllAsync();
        var settings = allSettings
            .Where(kv => !IsExcludedSettingKey(kv.Key))
            .ToDictionary(kv => kv.Key, kv => kv.Value);

        var histories = await _context.PlaybackHistories.AsNoTracking()
            .OrderBy(h => h.Id)
            .Select(h => new BackupPlaybackHistory
            {
                MovieId = h.MovieId,
                StartedAt = h.StartedAt,
                EndedAt = h.EndedAt,
                Duration = h.Duration,
                Percentage = h.Percentage,
                CreatedAt = h.CreatedAt,
            })
            .ToListAsync();

        var watched = await _context.WatchedMovies.AsNoTracking()
            .OrderBy(w => w.ImdbId)
            .Select(w => new BackupWatchedMovie
            {
                ImdbId = w.ImdbId,
                Title = w.Title,
                Actors = w.Actors,
                PlayCount = w.PlayCount,
                TotalDurationSec = w.TotalDurationSec,
                FirstWatchedAt = w.FirstWatchedAt,
                LastWatchedAt = w.LastWatchedAt,
            })
            .ToListAsync();

        var stars = await _context.FollowedStars.AsNoTracking()
            .OrderBy(s => s.Id)
            .Select(s => new BackupFollowedStar
            {
                Name = s.Name,
                JavbusId = s.JavbusId,
                CreatedAt = s.CreatedAt,
            })
            .ToListAsync();

        return Ok(new BackupPayload
        {
            Format = BackupFormat,
            SchemaVersion = BackupSchemaVersion,
            ExportedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss"),
            Stats = new BackupStats
            {
                PlaybackHistories = histories,
                WatchedMovies = watched,
            },
            Toolbox = new BackupToolbox
            {
                Recruit = new BackupRecruitConfig
                {
                    LastRunDate = await _settings.GetAsync(ToolboxSettingsHelper.RecruitLastRunKey),
                    Stars = stars,
                },
                Javsp = await ToolboxSettingsHelper.LoadJavspAsync(_settings),
            },
            Settings = settings,
        });
    }

    [HttpPost("import")]
    public async Task<ActionResult<BackupImportResult>> Import([FromBody] BackupPayload payload)
    {
        if (payload == null || !string.Equals(payload.Format, BackupFormat, StringComparison.Ordinal))
            return BadRequest(new { error = "无效的备份文件格式。" });
        if (payload.SchemaVersion != BackupSchemaVersion)
            return BadRequest(new { error = $"不支持的备份版本：{payload.SchemaVersion}。" });

        var result = new BackupImportResult();

        // 播放明细：仅导入影片仍在库中的记录，按 (MovieId, StartedAt, Duration, Percentage) 去重
        var movieIds = (await _context.Movies.AsNoTracking().Select(m => m.ImdbId).ToListAsync())
            .ToHashSet(StringComparer.Ordinal);
        var existingHistories = await _context.PlaybackHistories.AsNoTracking()
            .Select(h => new { h.MovieId, h.StartedAt, h.Duration, h.Percentage })
            .ToListAsync();
        var historySignatures = existingHistories
            .Select(h => HistorySignature(h.MovieId, h.StartedAt, h.Duration, h.Percentage))
            .ToHashSet(StringComparer.Ordinal);

        foreach (var item in payload.Stats?.PlaybackHistories ?? new())
        {
            var movieId = (item.MovieId ?? "").Trim();
            var startedAt = (item.StartedAt ?? "").Trim();
            if (movieId.Length == 0 || startedAt.Length == 0)
            {
                result.HistorySkippedMissingMovie++;
                continue;
            }
            if (!movieIds.Contains(movieId))
            {
                result.HistorySkippedMissingMovie++;
                continue;
            }
            var signature = HistorySignature(movieId, startedAt, item.Duration, item.Percentage);
            if (!historySignatures.Add(signature))
            {
                result.HistorySkippedDuplicate++;
                continue;
            }

            _context.PlaybackHistories.Add(new PlaybackHistory
            {
                MovieId = movieId,
                StartedAt = startedAt,
                EndedAt = string.IsNullOrWhiteSpace(item.EndedAt) ? null : item.EndedAt,
                Duration = item.Duration,
                Percentage = item.Percentage,
                CreatedAt = string.IsNullOrWhiteSpace(item.CreatedAt) ? startedAt : item.CreatedAt,
            });
            result.HistoryAdded++;
        }

        // 片单快照：按 ImdbId upsert；不在库中的影片保留为已删除记录
        var watchedByImdbId = (await _context.WatchedMovies.ToListAsync())
            .ToDictionary(w => w.ImdbId, StringComparer.Ordinal);
        foreach (var item in payload.Stats?.WatchedMovies ?? new())
        {
            var imdbId = (item.ImdbId ?? "").Trim();
            if (imdbId.Length == 0) continue;

            if (watchedByImdbId.TryGetValue(imdbId, out var existing))
            {
                existing.Title = item.Title ?? "";
                existing.Actors = item.Actors ?? "";
                existing.PlayCount = item.PlayCount;
                existing.TotalDurationSec = item.TotalDurationSec;
                existing.FirstWatchedAt = item.FirstWatchedAt ?? "";
                existing.LastWatchedAt = item.LastWatchedAt ?? "";
                result.WatchedUpdated++;
            }
            else
            {
                var entry = new WatchedMovie
                {
                    ImdbId = imdbId,
                    Title = item.Title ?? "",
                    Actors = item.Actors ?? "",
                    PlayCount = item.PlayCount,
                    TotalDurationSec = item.TotalDurationSec,
                    FirstWatchedAt = item.FirstWatchedAt ?? "",
                    LastWatchedAt = item.LastWatchedAt ?? "",
                };
                _context.WatchedMovies.Add(entry);
                watchedByImdbId[imdbId] = entry;
                result.WatchedAdded++;
            }
        }

        // 关注名单：按 JavbusId 去重合并
        var existingJavbusIds = (await _context.FollowedStars.AsNoTracking().Select(s => s.JavbusId).ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var item in payload.Toolbox?.Recruit?.Stars ?? new())
        {
            var name = (item.Name ?? "").Trim();
            var javbusId = (item.JavbusId ?? "").Trim().ToLowerInvariant();
            if (name.Length == 0 || javbusId.Length == 0 || !existingJavbusIds.Add(javbusId))
            {
                result.StarsSkipped++;
                continue;
            }
            _context.FollowedStars.Add(new FollowedStar
            {
                Name = name,
                JavbusId = javbusId,
                CreatedAt = string.IsNullOrWhiteSpace(item.CreatedAt)
                    ? DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss")
                    : item.CreatedAt,
            });
            result.StarsAdded++;
        }

        await _context.SaveChangesAsync();

        // 整体设置：覆盖同名键（排除敏感键/历史键/工具箱键）
        var incomingSettings = (payload.Settings ?? new())
            .Where(kv => !string.IsNullOrWhiteSpace(kv.Key) && !IsExcludedSettingKey(kv.Key))
            .ToDictionary(kv => kv.Key, kv => kv.Value ?? "");
        if (incomingSettings.Count > 0)
        {
            await _settings.SetManyAsync(incomingSettings);
            result.SettingsUpdated = incomingSettings.Count;
        }

        // 工具箱配置：Recruit 上次检查日期 + JavSP 设置
        var lastRunDate = (payload.Toolbox?.Recruit?.LastRunDate ?? "").Trim();
        if (lastRunDate.Length > 0)
        {
            await _settings.SetManyAsync(new Dictionary<string, string>
            {
                [ToolboxSettingsHelper.RecruitLastRunKey] = lastRunDate,
            });
        }

        if (payload.Toolbox?.Javsp != null)
        {
            var javsp = payload.Toolbox.Javsp;
            javsp.ProxyUrl = ToolboxSettingsHelper.NormalizeProxy(javsp.ProxyUrl);
            javsp.TimeoutSeconds = Math.Clamp(javsp.TimeoutSeconds, 1, 120);
            javsp.Retry = Math.Clamp(javsp.Retry, 0, 10);
            javsp.SleepSeconds = Math.Clamp(javsp.SleepSeconds, 0, 60);
            javsp.NormalCrawlers = CleanList(javsp.NormalCrawlers);
            javsp.Fc2Crawlers = CleanList(javsp.Fc2Crawlers);
            javsp.CidCrawlers = CleanList(javsp.CidCrawlers);
            if (javsp.NormalCrawlers.Count == 0) javsp.NormalCrawlers = new ToolboxJavspSettings().NormalCrawlers;
            if (javsp.Fc2Crawlers.Count == 0) javsp.Fc2Crawlers = new ToolboxJavspSettings().Fc2Crawlers;
            if (javsp.CidCrawlers.Count == 0) javsp.CidCrawlers = new ToolboxJavspSettings().CidCrawlers;
            await ToolboxSettingsHelper.SaveJavspAsync(_settings, javsp);
            result.JavspImported = true;
        }

        return Ok(result);
    }

    private static string HistorySignature(string movieId, string startedAt, int duration, double percentage) =>
        $"{movieId}\u001f{startedAt}\u001f{duration}\u001f{percentage:R}";

    private static List<string> CleanList(List<string>? values) =>
        (values ?? new())
            .Select(v => (v ?? "").Trim())
            .Where(v => v.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
}
