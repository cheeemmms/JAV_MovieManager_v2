using jav_manager_api.Data;
using jav_manager_api.Infrastructure;
using jav_manager_api.Middleware;
using jav_manager_api.Services;
using jav_manager_api.Services.Toolbox;
using Microsoft.EntityFrameworkCore;
using Serilog;
using System.Net;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, services, configuration) =>
    configuration.ReadFrom.Configuration(context.Configuration));

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var rawConnectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=Data/jav-manager.db";
var connectionString = ResolveSqliteConnectionString(rawConnectionString, builder.Environment.ContentRootPath);
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(connectionString));

builder.Services.AddSingleton<XmlProcessor>();
builder.Services.AddSingleton<PreviewThumbnailService>();
builder.Services.AddSingleton<ToolboxEngine>();
builder.Services.AddSingleton<ToolboxRecruitService>();
builder.Services.AddSingleton<ToolboxJavspService>();
builder.Services.AddScoped<FileScannerService>();
builder.Services.AddScoped<ActorService>();
builder.Services.AddScoped<MovieService>();
builder.Services.AddScoped<MovieQueryService>();
builder.Services.AddScoped<ScrapeService>();
builder.Services.AddScoped<SettingsStore>();
builder.Services.AddScoped<ActorAvatarSyncService>();
builder.Services.AddScoped<StatsService>();
builder.Services.AddScoped<WatchedMovieService>();
builder.Services.AddScoped<StreamService>();
builder.Services.AddScoped<LibraryDiagnosticsService>();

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
        var rawCertPath = remoteAccessConfig.GetValue<string>("CertificatePath") ?? "Certs/cert.pfx";
        var certPath = Path.IsPathRooted(rawCertPath)
            ? rawCertPath
            : Path.Combine(builder.Environment.ContentRootPath, rawCertPath);
        var certPassword = remoteAccessConfig.GetValue<string>("CertificatePassword") ?? "";
        CertificateInitializer.EnsureExists(certPath);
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
    DatabaseInitializer.Initialize(db);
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

static string ResolveSqliteConnectionString(string connectionString, string contentRoot)
{
    var parts = connectionString.Split(';', StringSplitOptions.RemoveEmptyEntries);
    var changed = false;
    for (var i = 0; i < parts.Length; i++)
    {
        var kv = parts[i].Split('=', 2);
        if (kv.Length == 2 && kv[0].Trim().Equals("Data Source", StringComparison.OrdinalIgnoreCase))
        {
            var dataSource = kv[1].Trim();
            if (!string.IsNullOrEmpty(dataSource) &&
                !dataSource.Equals(":memory:", StringComparison.OrdinalIgnoreCase) &&
                !Path.IsPathRooted(dataSource))
            {
                parts[i] = $"Data Source={Path.Combine(contentRoot, dataSource)}";
                changed = true;
            }
        }
    }
    return changed ? string.Join(';', parts) : connectionString;
}
