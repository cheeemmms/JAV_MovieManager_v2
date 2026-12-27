namespace jav_manager_api.Models.DTOs;

public class DiagnosticsSummary
{
    public int TotalMoviesInDb { get; set; }
    public int TotalVideosOnDisk { get; set; }
    public int BrokenVideoCount { get; set; }
    public int RelocatableVideoCount { get; set; }
    public int UnrecoverableVideoCount { get; set; }
    public int UnindexedVideoCount { get; set; }
    public int StaleNfoCount { get; set; }
    public int BrokenImageCount { get; set; }
    public int OrphanedMetadataCount { get; set; }
    public int ProgressMismatchCount { get; set; }
    public int IssueCount { get; set; }
}

public class DirectoryCheckItem
{
    public string RawPath { get; set; } = string.Empty;
    public string NormalizedPath { get; set; } = string.Empty;
    public bool Exists { get; set; }
    public bool Accessible { get; set; }
    public int VideoCount { get; set; }
    public bool HasPathNoise { get; set; }
    public string? SuggestedReplacementPath { get; set; }
    public string? Issue { get; set; }
}

public class EnvironmentHealth
{
    public bool DatabaseOk { get; set; }
    public string DatabaseIntegrity { get; set; } = string.Empty;
    public bool FfmpegAvailable { get; set; }
    public string? FfmpegPath { get; set; }
    public bool PythonRuntimeAvailable { get; set; }
    public bool ActorPhotoDirectoryConfigured { get; set; }
    public bool ActorPhotoDirectoryExists { get; set; }
    public bool JavspLibraryDirValid { get; set; }
    public string? JavspLibraryIssue { get; set; }
}

public class DiagnosticIssue
{
    public string Id { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Severity { get; set; } = "warning"; // error | warning | info
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public int Count { get; set; }
    public bool AutoFixable { get; set; }
    public List<string> Samples { get; set; } = new();
}

public class BrokenMovieItem
{
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string StoredPath { get; set; } = string.Empty;
    public string? SuggestedPath { get; set; }
    public bool CanRelocate { get; set; }
}

public class UnindexedVideoItem
{
    public string ImdbId { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string FilePath { get; set; } = string.Empty;
    public bool HasNfo { get; set; }
}

public class BrokenImageItem
{
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public bool MissingPoster { get; set; }
    public bool MissingFanart { get; set; }
    public bool CanHeal { get; set; }
}

public class DiagnosticsReport
{
    public string CheckedAt { get; set; } = string.Empty;
    public string OverallStatus { get; set; } = "healthy"; // healthy | warning | error
    public DiagnosticsSummary Summary { get; set; } = new();
    public List<DirectoryCheckItem> Directories { get; set; } = new();
    public EnvironmentHealth Environment { get; set; } = new();
    public List<DiagnosticIssue> Issues { get; set; } = new();
    public List<BrokenMovieItem> BrokenMovies { get; set; } = new();
    public List<UnindexedVideoItem> UnindexedVideos { get; set; } = new();
    public List<BrokenImageItem> BrokenImages { get; set; } = new();
}

public class DiagnosticsRepairRequest
{
    public bool FixDirectoryConfig { get; set; } = true;
    public bool RelocateBrokenVideos { get; set; } = true;
    public bool ImportNewVideos { get; set; } = true;
    public bool SyncNfoMetadata { get; set; } = true;
    public bool HealImages { get; set; } = true;
    public bool CleanOrphanMetadata { get; set; } = true;
    public bool RemoveUnrecoverableMovies { get; set; } = false;
}

public class RepairActionLog
{
    public string Category { get; set; } = string.Empty;
    public string Status { get; set; } = "fixed"; // fixed | skipped | failed
    public string Title { get; set; } = string.Empty;
    public string Detail { get; set; } = string.Empty;
}

public class DiagnosticsRepairResult
{
    public string RepairedAt { get; set; } = string.Empty;
    public long DurationMs { get; set; }
    public int DirectoryConfigFixed { get; set; }
    public int VideosRelocated { get; set; }
    public int NewVideosImported { get; set; }
    public int MetadataUpdated { get; set; }
    public int ImagesHealed { get; set; }
    public int OrphanEntitiesRemoved { get; set; }
    public int ProgressSynced { get; set; }
    public int UnrecoverableMoviesRemoved { get; set; }
    public int TotalFixed { get; set; }
    public List<RepairActionLog> Actions { get; set; } = new();
    public DiagnosticsReport AfterReport { get; set; } = new();
}

public class SingleMovieRepairResult
{
    public bool Fixed { get; set; }
    public string ImdbId { get; set; } = string.Empty;
    public string MovieLocation { get; set; } = string.Empty;
    public string PosterFileLocation { get; set; } = string.Empty;
    public string FanArtLocation { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}
