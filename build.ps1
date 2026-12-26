param(
    [string]$Configuration = "Release",
    [string]$OutputDir = "publish"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  JAV Movie Manager v2 - Build Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$publishDir = Join-Path $root $OutputDir
$apiPublishDir = Join-Path $publishDir "api"

function Clear-Directory {
    param(
        [string]$Path,
        [string[]]$Preserve = @()
    )
    if (Test-Path $Path) {
        $preservedItems = @{}
        foreach ($name in $Preserve) {
            $itemPath = Join-Path $Path $name
            if (Test-Path $itemPath) {
                $tempPath = "$itemPath.preserve"
                Remove-Item $tempPath -Recurse -Force -ErrorAction SilentlyContinue
                Rename-Item $itemPath $tempPath -Force
                $preservedItems[$name] = $tempPath
            }
        }
        # 注意：不直接管道给 Remove-Item —— PS 5.1 下个别 DirectoryInfo 会以
        # PSObject 形式传出导致 InputObjectNotBound 绑定失败；逐条 -LiteralPath 最稳
        Get-ChildItem -Path $Path -Exclude "*.preserve" | ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force
        }
        foreach ($kv in $preservedItems.GetEnumerator()) {
            $originalPath = Join-Path $Path $kv.Key
            Rename-Item $kv.Value $originalPath
        }
    }
    else {
        New-Item -ItemType Directory -Force -Path $Path | Out-Null
    }
}

# 若上一次构建在 preserve 阶段被中断，目录会以 *.preserve 残留。
# 在清空前先恢复，避免数据（如 Data 中的 SQLite）被遗漏或重复。
function Restore-Preserve {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return }
    Get-ChildItem -Path $Path -Filter "*.preserve" -Directory -ErrorAction SilentlyContinue | ForEach-Object {
        $origName = $_.Name -replace '\.preserve$', ''
        $origPath = Join-Path $Path $origName
        if (Test-Path $origPath) { Remove-Item $origPath -Recurse -Force }
        Rename-Item $_.FullName $origPath -Force
        Write-Host "  Recovered $origName from previous interrupted run." -ForegroundColor Yellow
    }
}

# 构建会重命名/删除 publish 下的目录；若本机仍有已发布的实例在运行，
# 文件句柄会导致 Rename-Item/Remove-Item 失败（Access denied）。
# 先停掉运行中实例以释放锁，构建结束后由用户重新启动托盘程序。
function Stop-RunningApp {
    $names = @("jav-manager-api", "jav-manager-tray")
    foreach ($n in $names) {
        $ps = Get-Process -Name $n -ErrorAction SilentlyContinue
        if ($ps) {
            Write-Host "  Stopping running $n (PID $($ps.Id -join ',')) to release file locks..." -ForegroundColor Yellow
            $ps | Stop-Process -Force
            $ps | Wait-Process -Timeout 15 -ErrorAction SilentlyContinue
        }
    }
}

Write-Host "[1/3] Building frontend..." -ForegroundColor Yellow
$webDir = Join-Path $root "jav-manager-web"
Push-Location $webDir
try {
    npm install --no-audit --no-fund
    npm run build
    Write-Host "  Frontend built successfully." -ForegroundColor Green
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "[2/3] Publishing API..." -ForegroundColor Yellow
$apiDir = Join-Path $root "jav-manager-api"
Push-Location $apiDir
try {
    $scraperSrc = Join-Path $apiDir "Scraper"
    $scraperDst = Join-Path $apiPublishDir "Scraper"
    if (-not (Test-Path $scraperSrc)) {
        throw "Scraper directory not found: $scraperSrc"
    }

    # 生成便携 Python 运行时（Scraper/Runtime/python），不依赖本机安装的 Python/venv。
    # 放在停止运行中实例之前，下载或安装失败时不会影响当前正在运行的程序。
    $prepareRuntimeScript = Join-Path $scraperSrc "prepare-runtime.ps1"
    if (-not (Test-Path $prepareRuntimeScript)) {
        throw "Runtime preparation script not found: $prepareRuntimeScript"
    }
    Write-Host "  Preparing portable Python runtime..." -ForegroundColor Yellow
    & $prepareRuntimeScript

    Stop-RunningApp
    Restore-Preserve $apiPublishDir
    Clear-Directory $apiPublishDir -Preserve @("Data", "Logs", "Certs")
    dotnet publish -c $Configuration -o $apiPublishDir --self-contained true
    Write-Host "  API published to $apiPublishDir" -ForegroundColor Green

    # 复制刮削器源码 + 便携 Python 运行时到发布目录，供运行时子进程调用。
    # Scraper/ 不属于 .NET 项目输出，dotnet publish 不会包含它，因此须随 publish 拷贝。
    # 注意：Copy-Item 在目标目录已存在时，会把源目录本身再套一层（Scraper/Scraper/...），
    # 导致运行时按 ContentRootPath/Scraper/... 查找失败。
    # 先显式删除目标，确保复制后为扁平结构 publish/api/Scraper/...。
    if (Test-Path $scraperDst) {
        Remove-Item -LiteralPath $scraperDst -Recurse -Force
    }
    Copy-Item -Path $scraperSrc -Destination $scraperDst -Recurse -Force

    # 旧的开发 venv 不可移植且不再使用；清掉源目录残留的 __pycache__，保持发布包干净。
    $obsoleteVenv = Join-Path $scraperDst "JavSP\.venv"
    if (Test-Path $obsoleteVenv) {
        Remove-Item -LiteralPath $obsoleteVenv -Recurse -Force
    }
    Get-ChildItem -LiteralPath $scraperDst -Directory -Recurse -Filter "__pycache__" -ErrorAction SilentlyContinue | ForEach-Object {
        Remove-Item -LiteralPath $_.FullName -Recurse -Force
    }
    Write-Host "  JavSP scraper + portable Python runtime copied to $scraperDst" -ForegroundColor Green
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "[3/3] Publishing TrayApp..." -ForegroundColor Yellow
$trayDir = Join-Path $root "jav-manager-tray"
Push-Location $trayDir
try {
    dotnet publish -c $Configuration -o $publishDir --self-contained true
    Write-Host "  TrayApp published to $publishDir" -ForegroundColor Green
    Copy-Item (Join-Path $root "update.ps1") $publishDir -Force
    Write-Host "  update.ps1 copied" -ForegroundColor Green
}
finally {
    Pop-Location
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Build Complete!" -ForegroundColor Green
Write-Host "  Output: $publishDir" -ForegroundColor Cyan
Write-Host "  Run:   jav-manager-tray.exe" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
