namespace jav_manager_api.Models.DTOs;

public class ScanResult
{
    public List<Movie> Movies { get; set; } = new();
    public List<string> AllImdbIds { get; set; } = new();
}
