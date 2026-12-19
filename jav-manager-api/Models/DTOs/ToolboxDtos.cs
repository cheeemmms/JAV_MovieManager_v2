namespace jav_manager_api.Models.DTOs;

public class RecruitStarInput
{
    public string Name { get; set; } = string.Empty;
    public string JavbusId { get; set; } = string.Empty;
}

public class RecruitImportRequest
{
    public string? Content { get; set; }
    public List<RecruitStarInput>? Stars { get; set; }
}

public class RecruitOpenRequest
{
    public List<string> Urls { get; set; } = new();
}

public class RecruitScanRequest
{
    public string? StartDate { get; set; }
}

public class RecruitStarDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string JavbusId { get; set; } = string.Empty;
    public bool InLibrary { get; set; }
    public int MovieCount { get; set; }
}

public class RecruitReleaseDto
{
    public string StarName { get; set; } = string.Empty;
    public string StarId { get; set; } = string.Empty;
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string ReleaseDate { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
}

public class RecruitProgress
{
    public string Status { get; set; } = "idle";
    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public int Current { get; set; }
    public int Total { get; set; }
    public string CurrentStar { get; set; } = string.Empty;
    public int NewCount { get; set; }
    public string Error { get; set; } = string.Empty;
}

public class RecruitStatusResponse
{
    public string? LastRunDate { get; set; }
    public RecruitProgress Progress { get; set; } = new();
}

public class RecruitResultsResponse
{
    public string? ScannedAt { get; set; }
    public List<RecruitReleaseDto> Items { get; set; } = new();
}

public class ToolboxJavspSettings
{
    public string ProxyUrl { get; set; } = string.Empty;
    public int TimeoutSeconds { get; set; } = 10;
    public int Retry { get; set; } = 3;
    public int SleepSeconds { get; set; } = 1;
    public bool Hardworking { get; set; } = true;
    public bool DownloadImages { get; set; } = true;
    public bool HighresCover { get; set; } = true;
    public bool WriteNfo { get; set; } = true;
    public bool NormalizeActressName { get; set; } = true;
    public List<string> NormalCrawlers { get; set; } = new() { "javbus", "javdb", "mgstage", "prestige", "jav321", "avsox" };
    public List<string> Fc2Crawlers { get; set; } = new() { "fc2", "javdb", "avsox", "javmenu", "fc2ppvdb" };
    public List<string> CidCrawlers { get; set; } = new() { "fanza" };
    public string ScanDirectory { get; set; } = string.Empty;
    public string LibraryDirectory { get; set; } = string.Empty;
}

public class JavspRunRequest
{
    public string Directory { get; set; } = string.Empty;
    public bool Force { get; set; }
}

public class JavspPreviewRequest
{
    public string Directory { get; set; } = string.Empty;
}

public class JavspPreviewResponse
{
    public int Total { get; set; }
    public int MissingNfo { get; set; }
}

public class JavspLogEntry
{
    public long Seq { get; set; }
    public string Time { get; set; } = string.Empty;
    public string Level { get; set; } = "info";
    public string Message { get; set; } = string.Empty;
}

public class JavspResultDto
{
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Error { get; set; } = string.Empty;
}

public class JavspStateResponse
{
    public string Status { get; set; } = "idle";
    public string Directory { get; set; } = string.Empty;
    public bool Force { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public int Total { get; set; }
    public int Current { get; set; }
    public string CurrentLabel { get; set; } = string.Empty;
    public int Ok { get; set; }
    public int Skipped { get; set; }
    public int Failed { get; set; }
    public string Error { get; set; } = string.Empty;
    public long NextLogSeq { get; set; }
    public List<JavspLogEntry> Logs { get; set; } = new();
    public List<JavspResultDto> Results { get; set; } = new();
}
