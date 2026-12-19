using System.Data.Common;
using jav_manager_api.Data;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace jav_manager_api.Infrastructure;

public static class DatabaseInitializer
{
    public static void Initialize(AppDbContext db)
    {
        EnsureDataDirectory(db);
        db.Database.EnsureCreated();
        EnsureSchemaColumns(db);
        BackfillHasNfo(db);
        EnsureWatchedMovieTable(db);
        BackfillWatchedMovies(db);
        EnsureToolboxTables(db);
    }

    private static void EnsureToolboxTables(AppDbContext context)
    {
        ExecuteSql(context, @"
CREATE TABLE IF NOT EXISTS ""FollowedStars"" (
    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_FollowedStars"" PRIMARY KEY AUTOINCREMENT,
    ""Name"" TEXT NOT NULL,
    ""JavbusId"" TEXT NOT NULL,
    ""CreatedAt"" TEXT NOT NULL
)");
        ExecuteSql(context, @"CREATE UNIQUE INDEX IF NOT EXISTS ""IX_FollowedStars_JavbusId"" ON ""FollowedStars"" (""JavbusId"")");
        ExecuteSql(context, @"
CREATE TABLE IF NOT EXISTS ""RecruitScanResults"" (
    ""Id"" INTEGER NOT NULL CONSTRAINT ""PK_RecruitScanResults"" PRIMARY KEY AUTOINCREMENT,
    ""StarName"" TEXT NOT NULL,
    ""StarId"" TEXT NOT NULL,
    ""ImdbId"" TEXT NOT NULL,
    ""Title"" TEXT NOT NULL,
    ""ReleaseDate"" TEXT NOT NULL,
    ""Url"" TEXT NOT NULL,
    ""ScannedAt"" TEXT NOT NULL
)");
    }

    private static void EnsureDataDirectory(AppDbContext db)
    {
        var cs = db.Database.GetConnectionString() ?? "";
        var dataSource = cs.Split(';').Select(s => s.Trim())
            .FirstOrDefault(s => s.StartsWith("Data Source", StringComparison.OrdinalIgnoreCase));
        if (dataSource is null) return;

        var dbFile = dataSource.Split('=', 2)[1].Trim();
        var dir = Path.GetDirectoryName(dbFile);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
            Directory.CreateDirectory(dir);
    }

    private static void WithOpenConnection(AppDbContext context, Action<DbConnection> action)
    {
        var conn = context.Database.GetDbConnection();
        var wasClosed = conn.State == System.Data.ConnectionState.Closed;
        if (wasClosed) conn.Open();
        try
        {
            action(conn);
        }
        finally
        {
            if (wasClosed) conn.Close();
        }
    }

    private static void ExecuteSql(AppDbContext context, string sql, Action<int>? onAffected = null)
    {
        WithOpenConnection(context, conn =>
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = sql;
            var affected = cmd.ExecuteNonQuery();
            onAffected?.Invoke(affected);
        });
    }

    // 观影片单快照表：EnsureCreated 只对新库建表，已有库需手动幂等建表。
    // 与 Movie 无外键——影片删库后记录保留（只增不减）。
    private static void EnsureWatchedMovieTable(AppDbContext context)
    {
        ExecuteSql(context, @"
CREATE TABLE IF NOT EXISTS ""WatchedMovies"" (
    ""ImdbId"" TEXT NOT NULL CONSTRAINT ""PK_WatchedMovies"" PRIMARY KEY,
    ""Title"" TEXT NOT NULL DEFAULT '',
    ""Actors"" TEXT NOT NULL DEFAULT '',
    ""PlayCount"" INTEGER NOT NULL DEFAULT 0,
    ""TotalDurationSec"" INTEGER NOT NULL DEFAULT 0,
    ""FirstWatchedAt"" TEXT NOT NULL DEFAULT '',
    ""LastWatchedAt"" TEXT NOT NULL DEFAULT ''
)");
    }

    // 幂等回填：将现有播放历史中"仍在库"的影片聚合进片单（已删影片的历史
    // 已随 Movie 级联删除，无法找回）。INSERT OR IGNORE 保证可每次启动安全重跑，
    // 不会与运行期 upsert 产生重复计数。
    private static void BackfillWatchedMovies(AppDbContext context)
    {
        ExecuteSql(context, @"
INSERT OR IGNORE INTO ""WatchedMovies""
    (""ImdbId"", ""Title"", ""Actors"", ""PlayCount"", ""TotalDurationSec"", ""FirstWatchedAt"", ""LastWatchedAt"")
SELECT
    ph.""MovieId"",
    COALESCE(m.""Title"", ''),
    COALESCE((
        SELECT GROUP_CONCAT(a.""Name"", ', ')
        FROM ""MovieActors"" ma JOIN ""Actors"" a ON a.""Id"" = ma.""ActorId""
        WHERE ma.""ImdbId"" = ph.""MovieId""
    ), ''),
    COUNT(*),
    COALESCE(SUM(ph.""Duration""), 0),
    MIN(ph.""StartedAt""),
    MAX(ph.""StartedAt"")
FROM ""PlaybackHistories"" ph
JOIN ""Movies"" m ON m.""ImdbId"" = ph.""MovieId""
GROUP BY ph.""MovieId""", affected =>
        {
            if (affected > 0)
                Log.Information("Backfilled {Count} watched movies into watchlist snapshot", affected);
        });
    }

    private static void EnsureSchemaColumns(AppDbContext context)
    {
        WithOpenConnection(context, conn =>
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "PRAGMA table_info(\"Movies\")";
            using (var reader = cmd.ExecuteReader())
            {
                while (reader.Read())
                {
                    if (reader.GetString(1).Equals("HasNfo", StringComparison.OrdinalIgnoreCase))
                        return;
                }
            }
            using var alt = conn.CreateCommand();
            alt.CommandText = "ALTER TABLE \"Movies\" ADD COLUMN \"HasNfo\" INTEGER NOT NULL DEFAULT 0";
            alt.ExecuteNonQuery();
        });
    }

    // 幂等回填：迁移新增 HasNfo 列时旧数据默认为 0，导致真正有 NFO 的影片被
    // "未知信息" 筛选误命中。凡带有任一元数据特征（简介/剧照/导演/工作室/年份/
    // 演员·类型·标签关联）的影片一律视为有 NFO。无 NFO 的孤儿影片（仅首帧封面、
    // 无上述任何字段）永远不会命中，故此语句可安全地在每次启动时重复执行。
    private static void BackfillHasNfo(AppDbContext context)
    {
        ExecuteSql(context, @"
UPDATE ""Movies"" SET ""HasNfo"" = 1
WHERE ""HasNfo"" = 0 AND (
    (""Plot"" IS NOT NULL AND ""Plot"" != '') OR
    (""FanArtLocation"" IS NOT NULL AND ""FanArtLocation"" != '') OR
    (""Director"" IS NOT NULL AND ""Director"" != '') OR
    (""Studio"" IS NOT NULL AND ""Studio"" != '') OR
    ""Year"" > 0 OR
    ""ImdbId"" IN (SELECT ""ImdbId"" FROM ""MovieActors"") OR
    ""ImdbId"" IN (SELECT ""ImdbId"" FROM ""MovieGenres"") OR
    ""ImdbId"" IN (SELECT ""ImdbId"" FROM ""MovieTags"")
)", affected =>
        {
            if (affected > 0)
                Log.Information("Backfilled HasNfo=true for {Count} existing movies with metadata", affected);
        });
    }
}
