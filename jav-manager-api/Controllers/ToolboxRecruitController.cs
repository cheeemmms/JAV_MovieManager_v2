using System.Diagnostics;
using System.Globalization;
using System.Text.RegularExpressions;
using jav_manager_api.Data;
using jav_manager_api.Models;
using jav_manager_api.Models.DTOs;
using jav_manager_api.Services;
using jav_manager_api.Services.Toolbox;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Controllers;

[ApiController]
[Route("api/toolbox/recruit")]
public class ToolboxRecruitController(
    AppDbContext _context,
    SettingsStore _settings,
    ToolboxRecruitService _service) : ControllerBase
{
    [HttpGet("stars")]
    public async Task<ActionResult<List<RecruitStarDto>>> GetStars()
    {
        var stars = await _context.FollowedStars.OrderBy(s => s.Name).ToListAsync();
        var names = stars.Select(s => s.Name).ToList();
        var actors = await _context.Actors
            .Where(a => names.Contains(a.Name))
            .Select(a => new { a.Id, a.Name })
            .ToListAsync();
        var actorIds = actors.Select(a => a.Id).ToList();
        var counts = await _context.MovieActors
            .Where(ma => actorIds.Contains(ma.ActorId))
            .GroupBy(ma => ma.ActorId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);
        var actorByName = actors.ToDictionary(a => a.Name, a => a.Id);

        return Ok(stars.Select(s =>
        {
            var inLibrary = actorByName.TryGetValue(s.Name, out var actorId);
            return new RecruitStarDto
            {
                Id = s.Id,
                Name = s.Name,
                JavbusId = s.JavbusId,
                InLibrary = inLibrary,
                MovieCount = inLibrary ? counts.GetValueOrDefault(actorId) : 0,
            };
        }).ToList());
    }

    [HttpPost("stars")]
    public async Task<ActionResult<RecruitStarDto>> AddStar([FromBody] RecruitStarInput input)
    {
        var name = (input.Name ?? "").Trim();
        var javbusId = (input.JavbusId ?? "").Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(name))
            return BadRequest(new { error = "请填写老师名称。" });
        if (string.IsNullOrWhiteSpace(javbusId))
            return BadRequest(new { error = "请填写 JavBus UID。" });
        if (await _context.FollowedStars.AnyAsync(s => s.JavbusId == javbusId))
            return Conflict(new { error = "该 JavBus UID 已在关注名单中。" });

        var star = new FollowedStar
        {
            Name = name,
            JavbusId = javbusId,
            CreatedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss"),
        };
        _context.FollowedStars.Add(star);
        await _context.SaveChangesAsync();

        var actor = await _context.Actors.FirstOrDefaultAsync(a => a.Name == name);
        var count = actor == null ? 0 : await _context.MovieActors.CountAsync(ma => ma.ActorId == actor.Id);
        return Ok(new RecruitStarDto
        {
            Id = star.Id,
            Name = star.Name,
            JavbusId = star.JavbusId,
            InLibrary = actor != null,
            MovieCount = count,
        });
    }

    [HttpDelete("stars/{id:int}")]
    public async Task<ActionResult> DeleteStar(int id)
    {
        var star = await _context.FollowedStars.FindAsync(id);
        if (star == null) return NotFound();
        _context.FollowedStars.Remove(star);
        await _context.SaveChangesAsync();
        return Ok(new { success = true });
    }

    [HttpPost("import")]
    public async Task<ActionResult> Import([FromBody] RecruitImportRequest request)
    {
        var inputs = new List<RecruitStarInput>();
        if (request.Stars != null && request.Stars.Count > 0)
        {
            inputs.AddRange(request.Stars);
        }
        else if (!string.IsNullOrWhiteSpace(request.Content))
        {
            inputs.AddRange(ParseStars(request.Content));
        }

        if (inputs.Count == 0)
            return BadRequest(new { error = "没有解析到可导入的老师名单。" });

        var existingIds = (await _context.FollowedStars.Select(s => s.JavbusId).ToListAsync()).ToHashSet();
        var added = 0;
        var skipped = 0;
        foreach (var input in inputs)
        {
            var name = (input.Name ?? "").Trim();
            var javbusId = (input.JavbusId ?? "").Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(javbusId))
            {
                skipped++;
                continue;
            }
            if (!existingIds.Add(javbusId))
            {
                skipped++;
                continue;
            }
            _context.FollowedStars.Add(new FollowedStar
            {
                Name = name,
                JavbusId = javbusId,
                CreatedAt = DateTime.Now.ToString("yyyy-MM-ddTHH:mm:ss"),
            });
            added++;
        }
        if (added > 0) await _context.SaveChangesAsync();
        return Ok(new { added, skipped, parsed = inputs.Count });
    }

    private static List<RecruitStarInput> ParseStars(string content)
    {
        var result = new List<RecruitStarInput>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        // NewMovie config.yaml: - { name: "xxx", id: "yyy" }
        var yamlRegex = new Regex(
            @"-\s*\{\s*name\s*:\s*[""']?(?<name>[^""',}]+)[""']?\s*,\s*id\s*:\s*[""']?(?<id>[^""',}\s]+)[""']?\s*\}",
            RegexOptions.Multiline);
        foreach (Match m in yamlRegex.Matches(content))
        {
            var name = m.Groups["name"].Value.Trim();
            var id = m.Groups["id"].Value.Trim().ToLowerInvariant();
            if (name.Length > 0 && id.Length > 0 && seen.Add(id))
                result.Add(new RecruitStarInput { Name = name, JavbusId = id });
        }

        // javbus_stars.md: | # | name | https://www.javbus.com/star/uid |
        if (result.Count == 0)
        {
            foreach (var rawLine in content.Split('\n'))
            {
                if (!rawLine.Contains("star/")) continue;
                var idMatch = Regex.Match(rawLine, @"star/([A-Za-z0-9_-]+)");
                if (!idMatch.Success) continue;
                var cells = rawLine.Split('|');
                var name = cells.Length >= 3 ? cells[2].Trim() : "";
                if (string.IsNullOrWhiteSpace(name) || name.Contains("女优名", StringComparison.Ordinal) || name.StartsWith("-"))
                    continue;
                var id = idMatch.Groups[1].Value.ToLowerInvariant();
                if (seen.Add(id))
                    result.Add(new RecruitStarInput { Name = name, JavbusId = id });
            }
        }

        return result;
    }

    [HttpPost("scan")]
    public async Task<ActionResult> Scan([FromBody] RecruitScanRequest request)
    {
        var startDate = (request.StartDate ?? "").Trim();
        if (string.IsNullOrEmpty(startDate))
            startDate = (await _settings.GetAsync(ToolboxSettingsHelper.RecruitLastRunKey)) ?? "";
        if (!DateOnly.TryParseExact(startDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            return BadRequest(new { error = "请提供有效的起始日期（YYYY-MM-DD）。" });

        var stars = await _context.FollowedStars.OrderBy(s => s.Name).ToListAsync();
        if (stars.Count == 0)
            return BadRequest(new { error = "关注名单为空，请先添加老师。" });

        if (_service.IsRunning)
            return Conflict(new { error = "已有检查任务在运行。" });

        var javspSettings = await ToolboxSettingsHelper.LoadJavspAsync(_settings);
        try
        {
            _service.Start(
                startDate,
                stars.Select(s => new RecruitStarInput { Name = s.Name, JavbusId = s.JavbusId }).ToList(),
                javspSettings.ProxyUrl);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { error = ex.Message });
        }
        catch (Exception ex)
        {
            return BadRequest(new { error = ex.Message });
        }

        return Accepted(new { status = "started" });
    }

    [HttpPost("stop")]
    public ActionResult Stop()
    {
        _service.Stop();
        return Ok(new { success = true });
    }

    [HttpGet("status")]
    public async Task<ActionResult<RecruitStatusResponse>> GetStatus()
    {
        return Ok(new RecruitStatusResponse
        {
            LastRunDate = await _settings.GetAsync(ToolboxSettingsHelper.RecruitLastRunKey),
            Progress = _service.GetProgress(),
        });
    }

    [HttpGet("results")]
    public async Task<ActionResult<RecruitResultsResponse>> GetResults()
    {
        var rows = await _context.RecruitScanResults
            .OrderBy(r => r.StarName)
            .ThenByDescending(r => r.ReleaseDate)
            .ToListAsync();
        return Ok(new RecruitResultsResponse
        {
            ScannedAt = rows.FirstOrDefault()?.ScannedAt,
            Items = rows.Select(r => new RecruitReleaseDto
            {
                StarName = r.StarName,
                StarId = r.StarId,
                ImdbId = r.ImdbId,
                Title = r.Title,
                ReleaseDate = r.ReleaseDate,
                Url = r.Url,
            }).ToList(),
        });
    }

    [HttpPost("open")]
    public ActionResult OpenInBrowser([FromBody] RecruitOpenRequest request)
    {
        var opened = 0;
        foreach (var raw in (request.Urls ?? new()).Take(60))
        {
            if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri)) continue;
            if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) continue;
            if (!uri.Host.Equals("javbus.com", StringComparison.OrdinalIgnoreCase) &&
                !uri.Host.EndsWith(".javbus.com", StringComparison.OrdinalIgnoreCase))
                continue;
            try
            {
                Process.Start(new ProcessStartInfo { FileName = uri.AbsoluteUri, UseShellExecute = true });
                opened++;
            }
            catch
            {
                // ignore single failure
            }
        }
        return Ok(new { opened });
    }
}
