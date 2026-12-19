using System.Text.Json;
using System.Text.RegularExpressions;
using jav_manager_api.Models.DTOs;

namespace jav_manager_api.Services.Toolbox;

public static class ToolboxSettingsHelper
{
    public const string JavspSettingsKey = "Toolbox:JavSP:Settings";
    public const string RecruitLastRunKey = "Toolbox:Recruit:LastRunDate";

    public static string NormalizeProxy(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        var v = value.Trim();
        if (Regex.IsMatch(v, @"^\d{2,5}$")) return $"http://127.0.0.1:{v}";
        if (!v.Contains("://", StringComparison.Ordinal)) return $"http://{v}";
        return v;
    }

    public static async Task<ToolboxJavspSettings> LoadJavspAsync(SettingsStore store)
    {
        var raw = await store.GetAsync(JavspSettingsKey);
        ToolboxJavspSettings? settings = null;
        if (!string.IsNullOrWhiteSpace(raw))
        {
            try
            {
                settings = JsonSerializer.Deserialize<ToolboxJavspSettings>(raw, new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true,
                });
            }
            catch
            {
                settings = null;
            }
        }

        if (settings == null)
        {
            settings = new ToolboxJavspSettings();
            var legacyPort = await store.GetAsync("JavSP:ProxyPort");
            if (!string.IsNullOrWhiteSpace(legacyPort))
                settings.ProxyUrl = NormalizeProxy(legacyPort);
        }

        settings.ProxyUrl = NormalizeProxy(settings.ProxyUrl);
        if (string.IsNullOrWhiteSpace(settings.LibraryDirectory))
            settings.LibraryDirectory = (await store.GetAsync("MovieDirectory") ?? "").Trim();
        if (settings.NormalCrawlers.Count == 0)
            settings.NormalCrawlers = new ToolboxJavspSettings().NormalCrawlers;
        if (settings.Fc2Crawlers.Count == 0)
            settings.Fc2Crawlers = new ToolboxJavspSettings().Fc2Crawlers;
        if (settings.CidCrawlers.Count == 0)
            settings.CidCrawlers = new ToolboxJavspSettings().CidCrawlers;
        return settings;
    }

    public static async Task SaveJavspAsync(SettingsStore store, ToolboxJavspSettings settings)
    {
        settings.ProxyUrl = NormalizeProxy(settings.ProxyUrl);
        await store.SetManyAsync(new Dictionary<string, string>
        {
            [JavspSettingsKey] = JsonSerializer.Serialize(settings),
        });
    }
}
