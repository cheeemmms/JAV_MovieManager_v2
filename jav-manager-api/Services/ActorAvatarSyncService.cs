using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json.Nodes;
using jav_manager_api.Data;
using jav_manager_api.Models;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Services;

/// <summary>
/// 从 gfriends 开源仓库自动维护女演员头像：
/// 拉取 Filetree.json 索引 → 按演员名匹配 → 下载缺失头像 → 删除库中已无该演员的头像。
/// </summary>
public class ActorAvatarSyncService
{
    private readonly AppDbContext _context;

    private const string DefaultRepoBaseUrl = "https://cdn.jsdelivr.net/gh/gfriends/gfriends@master";

    // 中/旧字形 → 日/新字形，对齐 gfriends 索引命名（如本地 澪 U+6FAA → 索引 澪 U+6F02）。
    private static readonly Dictionary<char, char> VariantMap = new()
    {
        ['澪'] = '澪',
        ['濱'] = '浜', ['﨑'] = '崎', ['縣'] = '県', ['處'] = '処', ['於'] = '于',
        ['邊'] = '辺', ['濵'] = '浜', ['檜'] = '桧', ['槇'] = '真', ['遙'] = '遥',
        ['薰'] = '薫', ['塚'] = '塚', ['纈'] = '緒', ['埜'] = '野', ['淸'] = '清',
        ['賣'] = '売', ['讀'] = '読', ['圖'] = '図', ['廣'] = '広', ['圓'] = '円',
        ['攜'] = '携', ['晝'] = '昼', ['內'] = '内', ['曆'] = '暦', ['歷'] = '歴',
        ['滿'] = '満', ['專'] = '専', ['對'] = '対', ['體'] = '体', ['國'] = '国',
        ['實'] = '実', ['榮'] = '栄', ['顯'] = '顕', ['隱'] = '隠', ['壓'] = '圧',
        ['惡'] = '悪', ['飮'] = '飲', ['觀'] = '観', ['權'] = '権', ['澤'] = '沢',
        ['峯'] = '峰', ['嶋'] = '島', ['麤'] = '麿', ['凜'] = '凛',
    };

    public ActorAvatarSyncService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ActorAvatarSyncResult> SyncAsync(CancellationToken ct = default)
    {
        var result = new ActorAvatarSyncResult { StartedAt = DateTime.Now };
        try
        {
            var settings = await _context.UserSettings
                .ToDictionaryAsync(s => s.Key, s => s.Value, ct);

            if (!settings.TryGetValue("ActorPhotoDirectory", out var photoDir) ||
                string.IsNullOrWhiteSpace(photoDir))
            {
                result.Error = "ActorPhotoDirectory is not configured. Set it in Settings first.";
                result.FinishedAt = DateTime.Now;
                return result;
            }

            if (!Directory.Exists(photoDir))
            {
                result.Error = $"Actor photo directory does not exist: {photoDir}";
                result.FinishedAt = DateTime.Now;
                return result;
            }

            var baseUrl = settings.TryGetValue("ActorAvatarRepoBaseUrl", out var b) &&
                          !string.IsNullOrWhiteSpace(b)
                ? b.TrimEnd('/')
                : DefaultRepoBaseUrl;
            var useAIFix = !settings.TryGetValue("ActorAvatarUseAIFix", out var ai) || ai != "false";

            Log.Information("ActorAvatarSync: fetching index from {BaseUrl}", baseUrl);
            var aliasMap = await BuildAliasIndexAsync(baseUrl, ct);

            var actorNames = await _context.Actors
                .Select(a => a.Name)
                .Where(n => !string.IsNullOrEmpty(n))
                .ToListAsync(ct);

            var libraryNorm = new HashSet<string>(actorNames.Select(Normalize));

            using var handler = new HttpClientHandler { AutomaticDecompression = DecompressionMethods.All };
            using var httpClient = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
            httpClient.DefaultRequestHeaders.AcceptEncoding.Add(new StringWithQualityHeaderValue("gzip"));
            httpClient.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("JAVManager", "1.0"));

            foreach (var name in actorNames)
            {
                ct.ThrowIfCancellationRequested();
                result.TotalActors++;

                var norm = Normalize(name);
                if (!aliasMap.TryGetValue(norm, out var candidates))
                {
                    result.NotMatched++;
                    result.NotMatchedList.Add(name);
                    continue;
                }

                var (dir, file) = PickCandidate(candidates, useAIFix);
                var destPath = Path.Combine(photoDir!, SafeFileName(name) + ".jpg");

                if (File.Exists(destPath))
                {
                    result.Unchanged++;
                    continue;
                }

                try
                {
                    var imgUrl = $"{baseUrl}/Content/{Uri.EscapeDataString(dir)}/{Uri.EscapeDataString(file)}";
                    var bytes = await WithRetry(() => httpClient.GetByteArrayAsync(imgUrl, ct));
                    await File.WriteAllBytesAsync(destPath, bytes, ct);
                    result.Downloaded++;
                }
                catch (Exception ex)
                {
                    Log.Warning("ActorAvatarSync: failed to download {Name}: {Msg}", name, ex.Message);
                    result.Errors++;
                }
            }

            // 清理：删除"演员已不在影片库"的孤儿头像（保留索引未覆盖的手动精品）。
            foreach (var filePath in Directory.EnumerateFiles(photoDir, "*", SearchOption.TopDirectoryOnly))
            {
                if (!filePath.EndsWith(".jpg", StringComparison.OrdinalIgnoreCase) &&
                    !filePath.EndsWith(".png", StringComparison.OrdinalIgnoreCase))
                    continue;

                var fileName = Path.GetFileNameWithoutExtension(filePath);
                if (!libraryNorm.Contains(Normalize(fileName)))
                {
                    try
                    {
                        File.Delete(filePath);
                        result.Deleted++;
                    }
                    catch (Exception ex)
                    {
                        Log.Warning("ActorAvatarSync: failed to delete {File}: {Msg}", filePath, ex.Message);
                        result.Errors++;
                    }
                }
            }

            Log.Information(
                "ActorAvatarSync done: total={Total} downloaded={Dl} unchanged={Un} notMatched={Nm} deleted={Del} errors={Err}",
                result.TotalActors, result.Downloaded, result.Unchanged, result.NotMatched, result.Deleted, result.Errors);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            Log.Error(ex, "ActorAvatarSync failed");
            result.Error = ex.Message;
        }

        result.FinishedAt = DateTime.Now;
        return result;
    }

    private static async Task<Dictionary<string, List<(string dir, string file)>>> BuildAliasIndexAsync(
        string baseUrl, CancellationToken ct)
    {
        using var handler = new HttpClientHandler { AutomaticDecompression = DecompressionMethods.All };
        using var httpClient = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
        httpClient.DefaultRequestHeaders.AcceptEncoding.Add(new StringWithQualityHeaderValue("gzip"));
        httpClient.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("JAVManager", "1.0"));

        var ftUrl = $"{baseUrl}/Filetree.json";
        var json = await WithRetry(() => httpClient.GetStringAsync(ftUrl, ct));
        var root = JsonNode.Parse(json) ?? throw new InvalidDataException("Filetree.json is empty");
        var content = root["Content"]?.AsObject()
                      ?? throw new InvalidDataException("Filetree.json missing Content node");

        var aliasMap = new Dictionary<string, List<(string dir, string file)>>();
        foreach (var dirEntry in content.AsObject())
        {
            var dir = dirEntry.Key;
            var inner = dirEntry.Value?.AsObject();
            if (inner == null) continue;
            foreach (var fileEntry in inner)
            {
                var aliasKey = fileEntry.Key;
                var physicalRaw = fileEntry.Value?.GetValue<string>() ?? "";
                var physical = physicalRaw.Split('?')[0];
                if (string.IsNullOrEmpty(physical)) continue;
                var normAlias = Normalize(Path.GetFileNameWithoutExtension(aliasKey));
                if (string.IsNullOrEmpty(normAlias)) continue;
                if (!aliasMap.TryGetValue(normAlias, out var list))
                {
                    list = new List<(string, string)>();
                    aliasMap[normAlias] = list;
                }
                list.Add((dir, physical));
            }
        }

        return aliasMap;
    }

    private static (string dir, string file) PickCandidate(List<(string dir, string file)> candidates, bool useAIFix)
    {
        if (useAIFix)
        {
            var ai = candidates.FirstOrDefault(c =>
                c.file.StartsWith("AI-Fix-", StringComparison.OrdinalIgnoreCase));
            if (ai.file != null) return ai;
        }
        return candidates[0];
    }

    private static async Task<T> WithRetry<T>(Func<Task<T>> action, int tries = 3)
    {
        for (var i = 0; i < tries - 1; i++)
        {
            try { return await action(); }
            catch { await Task.Delay(500 * (i + 1)); }
        }
        return await action();
    }

    /// <summary>
    /// 归一化演员名用于匹配：去 AI-Fix 前缀、去括号取主名、NFKC、异体字映射、小写。
    /// </summary>
    private static string Normalize(string s)
    {
        if (string.IsNullOrEmpty(s)) return s;
        if (s.StartsWith("AI-Fix-", StringComparison.OrdinalIgnoreCase))
            s = s["AI-Fix-".Length..];

        var paren = s.IndexOf('（');
        if (paren < 0) paren = s.IndexOf('(');
        if (paren >= 0) s = s[..paren];
        s = s.Trim();

        s = s.Normalize(NormalizationForm.FormKC);
        var sb = new StringBuilder(s.Length);
        foreach (var c in s)
            sb.Append(VariantMap.TryGetValue(c, out var mapped) ? mapped : c);
        return sb.ToString().ToLowerInvariant();
    }

    private static string SafeFileName(string name)
    {
        var invalid = Path.GetInvalidFileNameChars();
        var sb = new StringBuilder(name.Length);
        foreach (var c in name)
            sb.Append(invalid.Contains(c) ? '_' : c);
        return sb.ToString();
    }
}

public class ActorAvatarSyncResult
{
    public int TotalActors { get; set; }
    public int Downloaded { get; set; }
    public int Updated { get; set; }
    public int Unchanged { get; set; }
    public int NotMatched { get; set; }
    public int Deleted { get; set; }
    public int Errors { get; set; }
    public List<string> NotMatchedList { get; set; } = new();
    public string? Error { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime FinishedAt { get; set; }
    public double ElapsedSeconds => (FinishedAt - StartedAt).TotalSeconds;
}
