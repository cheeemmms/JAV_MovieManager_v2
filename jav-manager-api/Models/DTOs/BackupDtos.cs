namespace jav_manager_api.Models.DTOs;

public class BackupPayload
{
    public string Format { get; set; } = "jav-manager-backup";
    public int SchemaVersion { get; set; } = 1;
    public string ExportedAt { get; set; } = string.Empty;
    public BackupStats Stats { get; set; } = new();
    public BackupToolbox Toolbox { get; set; } = new();
    public Dictionary<string, string> Settings { get; set; } = new();
}

public class BackupStats
{
    public List<BackupPlaybackHistory> PlaybackHistories { get; set; } = new();
    public List<BackupWatchedMovie> WatchedMovies { get; set; } = new();
}

public class BackupPlaybackHistory
{
    public string MovieId { get; set; } = string.Empty;
    public string StartedAt { get; set; } = string.Empty;
    public string? EndedAt { get; set; }
    public int Duration { get; set; }
    public double Percentage { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

public class BackupWatchedMovie
{
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Actors { get; set; } = string.Empty;
    public int PlayCount { get; set; }
    public long TotalDurationSec { get; set; }
    public string FirstWatchedAt { get; set; } = string.Empty;
    public string LastWatchedAt { get; set; } = string.Empty;
}

public class BackupToolbox
{
    public BackupRecruitConfig Recruit { get; set; } = new();
    public ToolboxJavspSettings? Javsp { get; set; }
}

public class BackupRecruitConfig
{
    public string? LastRunDate { get; set; }
    public List<BackupFollowedStar> Stars { get; set; } = new();
}

public class BackupFollowedStar
{
    public string Name { get; set; } = string.Empty;
    public string JavbusId { get; set; } = string.Empty;
    public string CreatedAt { get; set; } = string.Empty;
}

public class BackupImportResult
{
    public int HistoryAdded { get; set; }
    public int HistorySkippedDuplicate { get; set; }
    public int HistorySkippedMissingMovie { get; set; }
    public int WatchedAdded { get; set; }
    public int WatchedUpdated { get; set; }
    public int StarsAdded { get; set; }
    public int StarsSkipped { get; set; }
    public int SettingsUpdated { get; set; }
    public bool JavspImported { get; set; }
}
