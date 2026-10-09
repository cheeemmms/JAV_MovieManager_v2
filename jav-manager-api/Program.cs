using jav_manager_api.Data;
using jav_manager_api.Middleware;
using jav_manager_api.Services;
using Microsoft.EntityFrameworkCore;
using Serilog;
using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, services, configuration) =>
    configuration.ReadFrom.Configuration(context.Configuration));

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=Data/jav-manager.db";
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(connectionString));

builder.Services.AddSingleton<XmlProcessor>();
builder.Services.AddSingleton<PreviewThumbnailService>();
builder.Services.AddSingleton<JavScraperService>();
builder.Services.AddScoped<FileScannerService>();
builder.Services.AddScoped<ActorService>();
builder.Services.AddScoped<MovieService>();
builder.Services.AddScoped<ScrapeService>();
builder.Services.AddScoped<ActorAvatarSyncService>();
builder.Services.AddScoped<StatsService>();
builder.Services.AddScoped<WatchedMovieService>();
builder.Services.AddScoped<StreamService>();

var corsOrigins = builder.Configuration.GetSection("ApiSettings:CorsOrigins").Get<string[]>()
    ?? new[] { "http://localhost:5173", "http://localhost:5000" };

var remoteEnabled = builder.Configuration.GetValue<bool>("RemoteAccess:Enabled");

if (remoteEnabled)
{
    builder.Services.AddCors(options =>
        options.AddDefaultPolicy(policy =>
            policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));
}
else
{
    builder.Services.AddCors(options =>
    {
        options.AddDefaultPolicy(policy =>
            policy.WithOrigins(corsOrigins)
                  .AllowAnyHeader()
                  .AllowAnyMethod());
    });
}

var remoteAccessConfig = builder.Configuration.GetSection("RemoteAccess");

if (remoteEnabled)
{
    var useHttps = remoteAccessConfig.GetValue<bool>("UseHttps");
    var port = remoteAccessConfig.GetValue<int>("Port");
    var bindAddr = remoteAccessConfig.GetValue<string>("BindAddress") ?? "0.0.0.0";

    if (useHttps)
    {
        var certPath = remoteAccessConfig.GetValue<string>("CertificatePath") ?? "Certs/cert.pfx";
        var certPassword = remoteAccessConfig.GetValue<string>("CertificatePassword") ?? "";
        EnsureCertificateExists(certPath);
        builder.WebHost.ConfigureKestrel(o =>
        {
            o.Listen(IPAddress.Parse(bindAddr), port, listenOptions =>
                listenOptions.UseHttps(certPath, certPassword));
            o.Listen(IPAddress.Parse(bindAddr), port + 1);
        });
    }
}

var app = builder.Build();

if (remoteEnabled)
{
    var useHttps = remoteAccessConfig.GetValue<bool>("UseHttps");
    var port = remoteAccessConfig.GetValue<int>("Port");
    var bindAddr = remoteAccessConfig.GetValue<string>("BindAddress") ?? "0.0.0.0";
    var protocol = useHttps ? "https" : "http";

    if (!useHttps)
    {
        app.Urls.Add($"{protocol}://{bindAddr}:{port}");
    }

    var localIPs = NetworkHelper.GetLocalIPs();
    foreach (var ip in localIPs)
        Log.Information("Remote access available at: {Protocol}://{IP}:{Port}", protocol, ip, port);

    if (useHttps)
    {
        var mediaPort = port + 1;
        foreach (var ip in localIPs)
            Log.Information("Media stream (HTTP): http://{IP}:{Port}", ip, mediaPort);
        _ = NetworkHelper.CheckPortForwardingAsync(mediaPort).ContinueWith(t =>
        {
            if (t.Result)
                Log.Warning("WARNING: Port {Port} may be reachable from public internet!", mediaPort);
        });
    }

    _ = NetworkHelper.CheckPortForwardingAsync(port).ContinueWith(t =>
    {
        if (t.Result)
            Log.Warning("WARNING: Port {Port} may be reachable from public internet!", port);
    });
}
else
{
    var urls = Environment.GetEnvironmentVariable("ASPNETCORE_URLS")
        ?? builder.Configuration.GetValue<string>("ApiSettings:Urls")
        ?? "http://localhost:5000";
    app.Urls.Add(urls);
}

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var cs = db.Database.GetConnectionString() ?? "";
    var dataSource = cs.Split(';').Select(s => s.Trim())
        .FirstOrDefault(s => s.StartsWith("Data Source", StringComparison.OrdinalIgnoreCase));
    if (dataSource is not null)
    {
        var dbFile = dataSource.Split('=', 2)[1].Trim();
        var dir = Path.GetDirectoryName(dbFile);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
            Directory.CreateDirectory(dir);
    }
    db.Database.EnsureCreated();
    EnsureSchemaColumns(db);
    BackfillHasNfo(db);
    EnsureWatchedMovieTable(db);
    BackfillWatchedMovies(db);
}

// 观影片单快照表：EnsureCreated 只对新库建表，已有库需手动幂等建表。
// 与 Movie 无外键——影片删库后记录保留（只增不减）。
static void EnsureWatchedMovieTable(AppDbContext context)
{
    var conn = context.Database.GetDbConnection();
    var wasClosed = conn.State == System.Data.ConnectionState.Closed;
    if (wasClosed) conn.Open();
    try
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
CREATE TABLE IF NOT EXISTS ""WatchedMovies"" (
    ""ImdbId"" TEXT NOT NULL CONSTRAINT ""PK_WatchedMovies"" PRIMARY KEY,
    ""Title"" TEXT NOT NULL DEFAULT '',
    ""Actors"" TEXT NOT NULL DEFAULT '',
    ""PlayCount"" INTEGER NOT NULL DEFAULT 0,
    ""TotalDurationSec"" INTEGER NOT NULL DEFAULT 0,
    ""FirstWatchedAt"" TEXT NOT NULL DEFAULT '',
    ""LastWatchedAt"" TEXT NOT NULL DEFAULT ''
)";
        cmd.ExecuteNonQuery();
    }
    finally
    {
        if (wasClosed) conn.Close();
    }
}

// 幂等回填：将现有播放历史中"仍在库"的影片聚合进片单（已删影片的历史
// 已随 Movie 级联删除，无法找回）。INSERT OR IGNORE 保证可每次启动安全重跑，
// 不会与运行期 upsert 产生重复计数。
static void BackfillWatchedMovies(AppDbContext context)
{
    var conn = context.Database.GetDbConnection();
    var wasClosed = conn.State == System.Data.ConnectionState.Closed;
    if (wasClosed) conn.Open();
    try
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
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
GROUP BY ph.""MovieId""";
        var affected = cmd.ExecuteNonQuery();
        if (affected > 0)
            Log.Information("Backfilled {Count} watched movies into watchlist snapshot", affected);
    }
    finally
    {
        if (wasClosed) conn.Close();
    }
}

static void EnsureSchemaColumns(AppDbContext context)
{
    var conn = context.Database.GetDbConnection();
    var wasClosed = conn.State == System.Data.ConnectionState.Closed;
    if (wasClosed) conn.Open();
    try
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "PRAGMA table_info(\"Movies\")";
        using var reader = cmd.ExecuteReader();
        bool hasColumn = false;
        while (reader.Read())
        {
            if (reader.GetString(1).Equals("HasNfo", StringComparison.OrdinalIgnoreCase))
            {
                hasColumn = true;
                break;
            }
        }
        reader.Close();
        if (!hasColumn)
        {
            using var alt = conn.CreateCommand();
            alt.CommandText = "ALTER TABLE \"Movies\" ADD COLUMN \"HasNfo\" INTEGER NOT NULL DEFAULT 0";
            alt.ExecuteNonQuery();
        }
    }
    finally
    {
        if (wasClosed) conn.Close();
    }
}

// 幂等回填：迁移新增 HasNfo 列时旧数据默认为 0，导致真正有 NFO 的影片被
// "未知信息" 筛选误命中。凡带有任一元数据特征（简介/剧照/导演/工作室/年份/
// 演员·类型·标签关联）的影片一律视为有 NFO。无 NFO 的孤儿影片（仅首帧封面、
// 无上述任何字段）永远不会命中，故此语句可安全地在每次启动时重复执行。
static void BackfillHasNfo(AppDbContext context)
{
    var conn = context.Database.GetDbConnection();
    var wasClosed = conn.State == System.Data.ConnectionState.Closed;
    if (wasClosed) conn.Open();
    try
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"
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
)";
        var affected = cmd.ExecuteNonQuery();
        if (affected > 0)
            Log.Information("Backfilled HasNfo=true for {Count} existing movies with metadata", affected);
    }
    finally
    {
        if (wasClosed) conn.Close();
    }
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

if (remoteEnabled)
{
    app.UseMiddleware<RateLimitMiddleware>();
    app.UseMiddleware<TokenAuthMiddleware>();
}

app.UseCors();
app.UseSerilogRequestLogging();
app.UseStaticFiles();
app.MapControllers();

app.MapFallbackToFile("index.html");

app.Run();

void EnsureCertificateExists(string path)
{
    if (File.Exists(path)) return;

    var dir = Path.GetDirectoryName(path);
    if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
        Directory.CreateDirectory(dir);

    using var rsa = RSA.Create(2048);
    var req = new CertificateRequest("CN=JAV Manager Local", rsa,
        HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
    req.CertificateExtensions.Add(
        new X509BasicConstraintsExtension(false, false, 0, false));
    req.CertificateExtensions.Add(
        new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature, false));

    var cert = req.CreateSelfSigned(DateTimeOffset.Now, DateTimeOffset.Now.AddYears(10));
    File.WriteAllBytes(path, cert.Export(X509ContentType.Pfx));
    Log.Information("Self-signed certificate generated at {Path}", path);
}
