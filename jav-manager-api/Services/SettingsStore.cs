using jav_manager_api.Data;
using jav_manager_api.Models;
using Microsoft.EntityFrameworkCore;

namespace jav_manager_api.Services;

public class SettingsStore(AppDbContext context)
{
    public Task<Dictionary<string, string>> GetAllAsync() =>
        context.UserSettings.AsNoTracking().ToDictionaryAsync(s => s.Key, s => s.Value);

    public async Task<string?> GetAsync(string key) =>
        (await context.UserSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Key == key))?.Value;

    public async Task<bool> GetBoolAsync(string key, bool fallback = false) =>
        bool.TryParse(await GetAsync(key), out var value) ? value : fallback;

    public async Task SetManyAsync(Dictionary<string, string> settings)
    {
        foreach (var (key, value) in settings)
        {
            var existing = await context.UserSettings.FirstOrDefaultAsync(s => s.Key == key);
            if (existing != null)
                existing.Value = value;
            else
                context.UserSettings.Add(new UserSettings { Key = key, Value = value });
        }
        await context.SaveChangesAsync();
    }
}
