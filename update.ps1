param(
    [Parameter(Mandatory=$true)]
    [string]$NewVersionPath
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$newApi = Join-Path $NewVersionPath "api"
if (-not (Test-Path $newApi)) {
    Write-Host "ERROR: $newApi not found" -ForegroundColor Red
    Write-Host "Usage: .\update.ps1 -NewVersionPath D:\path\to\new\publish" -ForegroundColor Yellow
    exit 1
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  JAV Movie Manager v2 - Update Tool" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "This will replace all program files while keeping your data." -ForegroundColor Yellow
Write-Host "Database, logs, and HTTPS certs in api\Data\, api\Logs\, api\Certs\ will NOT be touched." -ForegroundColor Yellow
Write-Host ""

$confirm = Read-Host "Type 'yes' to continue"
if ($confirm -ne "yes") {
    Write-Host "Update cancelled." -ForegroundColor Gray
    exit 0
}

foreach ($procName in @("jav-manager-tray", "jav-manager-api")) {
    $running = Get-Process -Name $procName -ErrorAction SilentlyContinue
    if ($running) {
        Write-Host "Stopping running $procName..." -ForegroundColor Yellow
        $running | Stop-Process -Force
        $running | Wait-Process -Timeout 15 -ErrorAction SilentlyContinue
    }
}

$preserveFolders = @("Data", "Logs", "Certs")
$currentApi = Join-Path $root "api"

Write-Host "[1/3] Preserving data..." -ForegroundColor Yellow
$backupDir = Join-Path $env:TEMP ("jav-manager-backup-" + [DateTime]::Now.ToString("yyyyMMddHHmmss"))
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
foreach ($folder in $preserveFolders) {
    $src = Join-Path $currentApi $folder
    if (Test-Path $src) {
        Copy-Item -Recurse -Force $src (Join-Path $backupDir $folder)
        Write-Host "  Saved $folder" -ForegroundColor Green
    }
}

Write-Host "[2/3] Replacing program files..." -ForegroundColor Yellow
Get-ChildItem -Path $root -Exclude "update.ps1" | ForEach-Object {
    Remove-Item -LiteralPath $_.FullName -Recurse -Force
}
Copy-Item -Recurse -Force "$NewVersionPath\*" $root

Write-Host "[3/3] Restoring data..." -ForegroundColor Yellow
foreach ($folder in $preserveFolders) {
    $src = Join-Path $backupDir $folder
    $dest = Join-Path $currentApi $folder
    if (Test-Path $src) {
        if (Test-Path $dest) { Remove-Item -LiteralPath $dest -Recurse -Force }
        Copy-Item -Recurse -Force $src $dest
        Write-Host "  Restored $folder" -ForegroundColor Green
    }
}
Remove-Item -LiteralPath $backupDir -Recurse -Force

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Update Complete!" -ForegroundColor Green
Write-Host "  Your data has been preserved." -ForegroundColor Green
Write-Host "  Run jav-manager-tray.exe to start." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
