param(
    [string]$RuntimeDir = (Join-Path $PSScriptRoot "Runtime"),
    [string]$PythonVersion = "3.11.9",
    [string]$IndexUrl = "",
    [switch]$Force
)

$ErrorActionPreference = "Stop"

$pythonDir = Join-Path $RuntimeDir "python"
$pythonExe = Join-Path $pythonDir "python.exe"
$requirementsFile = Join-Path $PSScriptRoot "requirements-runtime.txt"
$markerFile = Join-Path $RuntimeDir ".runtime-version"

if (-not (Test-Path -LiteralPath $requirementsFile)) {
    throw "依赖清单不存在: $requirementsFile"
}

$requirementsHash = (Get-FileHash -LiteralPath $requirementsFile -Algorithm SHA256).Hash
$runtimeStamp = "python=$PythonVersion;requirements=$requirementsHash"

if (-not $Force -and (Test-Path -LiteralPath $pythonExe) -and (Test-Path -LiteralPath $markerFile)) {
    $existingStamp = (Get-Content -LiteralPath $markerFile -Raw -ErrorAction SilentlyContinue).Trim()
    if ($existingStamp -eq $runtimeStamp) {
        Write-Host "  Scraper portable runtime is up to date: $pythonDir" -ForegroundColor Green
        return
    }
}

$uv = Get-Command uv -ErrorAction SilentlyContinue
if (-not $uv) {
    throw "未找到 uv。请先安装 uv (https://docs.astral.sh/uv/) 后重新运行本脚本或 build.ps1。"
}

if ($Force -and (Test-Path -LiteralPath $RuntimeDir)) {
    Remove-Item -LiteralPath $RuntimeDir -Recurse -Force
}

$cacheDir = Join-Path $env:TEMP "javm-scraper-runtime-cache"
New-Item -ItemType Directory -Force -Path $cacheDir | Out-Null
$zipName = "python-$PythonVersion-embed-amd64.zip"
$zipPath = Join-Path $cacheDir $zipName
$downloadUrl = "https://www.python.org/ftp/python/$PythonVersion/$zipName"

if (-not (Test-Path -LiteralPath $zipPath) -or (Get-Item -LiteralPath $zipPath).Length -lt 1MB) {
    Write-Host "  Downloading $downloadUrl ..." -ForegroundColor Yellow
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($curl) {
        & $curl.Source --fail --location --retry 3 --retry-delay 2 --silent --show-error --output $zipPath $downloadUrl
        if ($LASTEXITCODE -ne 0) {
            throw "下载 Python 便携运行时失败 (curl 退出码 $LASTEXITCODE): $downloadUrl"
        }
    }
    else {
        Invoke-WebRequest -Uri $downloadUrl -OutFile $zipPath -UseBasicParsing
    }
    if ((Get-Item -LiteralPath $zipPath).Length -lt 1MB) {
        throw "下载的 Python 便携运行时压缩包异常: $zipPath"
    }
}

if (Test-Path -LiteralPath $pythonDir) {
    Remove-Item -LiteralPath $pythonDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $pythonDir | Out-Null
Expand-Archive -LiteralPath $zipPath -DestinationPath $pythonDir -Force

$pthFile = Get-ChildItem -LiteralPath $pythonDir -Filter "python*._pth" -File | Select-Object -First 1
if (-not $pthFile) {
    throw "未找到 embeddable Python 的 ._pth 文件: $pythonDir"
}

$pthLines = [System.Collections.Generic.List[string]]::new()
$hasSitePackages = $false
$hasImportSite = $false
foreach ($line in Get-Content -LiteralPath $pthFile.FullName) {
    $trimmed = $line.Trim()
    if ($trimmed -eq "#import site") {
        $pthLines.Add("import site")
        $hasImportSite = $true
    }
    elseif ($trimmed -eq "import site") {
        $pthLines.Add("import site")
        $hasImportSite = $true
    }
    elseif ($trimmed -ieq "Lib\site-packages") {
        $pthLines.Add("Lib\site-packages")
        $hasSitePackages = $true
    }
    else {
        $pthLines.Add($line)
        if ($trimmed -eq "." -and -not $hasSitePackages) {
            $pthLines.Add("Lib\site-packages")
            $hasSitePackages = $true
        }
    }
}
if (-not $hasSitePackages) {
    $pthLines.Add("Lib\site-packages")
}
if (-not $hasImportSite) {
    $pthLines.Add("import site")
}
Set-Content -LiteralPath $pthFile.FullName -Value $pthLines -Encoding Ascii

New-Item -ItemType Directory -Force -Path (Join-Path $pythonDir "Lib\site-packages") | Out-Null

Write-Host "  Installing scraper runtime dependencies with uv..." -ForegroundColor Yellow
$installArgs = @("pip", "install", "--python", $pythonExe, "--requirement", $requirementsFile)
if ($IndexUrl) {
    $installArgs += @("--default-index", $IndexUrl)
}
& $uv.Source @installArgs
if ($LASTEXITCODE -ne 0) {
    throw "uv pip install 失败，退出码: $LASTEXITCODE（可通过 -IndexUrl 指定 PyPI 镜像，例如 https://pypi.tuna.tsinghua.edu.cn/simple）"
}

$smokeCode = @'
import sys
import lxml.html
from lxml.html.clean import Cleaner
from PIL import Image
import cryptography
from Crypto.Cipher import AES
import win32crypt
import yaml
import bs4
import arrow
import cloudscraper
import confz
import pendulum
import pydantic
import tqdm
from playwright.sync_api import sync_playwright
assert getattr(sys, 'base_prefix', '') == sys.prefix, f'not a portable runtime: base_prefix={sys.base_prefix}, prefix={sys.prefix}'
print(sys.prefix)
'@
$smokeOutput = $smokeCode | & $pythonExe - 2>&1
if ($LASTEXITCODE -ne 0) {
    throw "便携 Python 运行时自检失败: $($smokeOutput -join [Environment]::NewLine)"
}

Set-Content -LiteralPath $markerFile -Value $runtimeStamp -Encoding Ascii
$sizeMb = [math]::Round(((Get-ChildItem -LiteralPath $RuntimeDir -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 1)
Write-Host "  Scraper portable runtime ready: $pythonDir ($sizeMb MB)" -ForegroundColor Green
