using System.ComponentModel.DataAnnotations;

namespace jav_manager_api.Models;

public class RecruitScanResult
{
    [Key]
    public int Id { get; set; }
    public string StarName { get; set; } = string.Empty;
    public string StarId { get; set; } = string.Empty;
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ReleaseDate { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string ScannedAt { get; set; } = string.Empty;
}
