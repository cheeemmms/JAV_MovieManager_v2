namespace jav_manager_api.Models.DTOs;

public class WatchlistActorDto
{
    public string Name { get; set; } = string.Empty;
    public bool InLibrary { get; set; }
}

public class WatchlistItemDto
{
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public List<WatchlistActorDto> Actors { get; set; } = new();
    public int PlayCount { get; set; }
    public long TotalDurationSec { get; set; }
    public string FirstWatchedAt { get; set; } = string.Empty;
    public string LastWatchedAt { get; set; } = string.Empty;
    /// <summary>影片当前是否在库（实时 join Movie 判定）</summary>
    public bool InLibrary { get; set; }
}
