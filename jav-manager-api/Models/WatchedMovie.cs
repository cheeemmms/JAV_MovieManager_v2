using System.ComponentModel.DataAnnotations;

namespace jav_manager_api.Models;

/// <summary>
/// 观影片单快照表。与 Movie 无外键关联——影片从库中删除后记录仍保留（只增不减）。
/// 标题/演员为播放时的快照字符串；在库状态由查询时实时 join Movie 判定。
/// </summary>
public class WatchedMovie
{
    [Key]
    public string ImdbId { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    /// <summary>演员名快照，", " 分隔</summary>
    public string Actors { get; set; } = string.Empty;
    public int PlayCount { get; set; }
    public long TotalDurationSec { get; set; }
    public string FirstWatchedAt { get; set; } = string.Empty;
    public string LastWatchedAt { get; set; } = string.Empty;
}
