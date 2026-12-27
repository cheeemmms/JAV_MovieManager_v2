namespace jav_manager_api.Models.DTOs;

public class ScanResult
{
    public List<Movie> Movies { get; set; } = new();
    public List<string> AllImdbIds { get; set; } = new();
    public List<string> ValidDirectories { get; set; } = new();
    public List<string> MissingDirectories { get; set; } = new();
    public List<string> Warnings { get; set; } = new();
    public bool HadFatalError { get; set; }
    public int DiscoveredVideoFiles { get; set; }
    public int SkippedNfoCount { get; set; }
}
