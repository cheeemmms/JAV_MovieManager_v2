namespace jav_manager_api.Models.DTOs;

public class ActorStatsResponse
{
    public int MovieCount { get; set; }
    public int TotalPlayCount { get; set; }
    public long TotalDuration { get; set; }
    public double AverageRating { get; set; }
    public int FavoriteMovieCount { get; set; }
    public string? LastPlayedAt { get; set; }
    public int MonthlyPlayCount { get; set; }
}
