# 🎬 JAV MovieManager v2

<p align="center">
  <img src="https://img.shields.io/badge/.NET-9.0-512BD4?style=flat-square&logo=dotnet" alt=".NET 9" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/shadcn/ui-latest-000000?style=flat-square&logo=shadcnui" alt="shadcn/ui" />
  <img src="https://img.shields.io/badge/SQLite-3-003B57?style=flat-square&logo=sqlite" alt="SQLite 3" />
  <img src="https://img.shields.io/badge/license-GPL--3.0-blue?style=flat-square" alt="GPL-3.0 License" />
</p>

<p align="center">
  <strong>A modern Japanese Adult Video (JAV) library manager with built-in web player and toolbox.</strong><br />
  Rewritten from scratch — .NET 9 + React 19 + Tailwind CSS 4 + ArtPlayer.
</p>

---

> **This project is a complete rewrite** of [JAV_MovieManager](https://github.com/4evergaeul/JAV_MovieManager) by [@4evergaeul](https://github.com/4evergaeul). The original project was built with .NET 5 + React 17 + Ant Design 4 and relied on PotPlayer for external playback. This v2 rewrites the stack to .NET 9 + React 19 + TypeScript 6 + Tailwind CSS 4 + shadcn/ui, with an embedded ArtPlayer (and native `<video>` on iOS/iPadOS) for in-browser playback.

---

## ⚠️ Disclaimer

This software is designed for managing and browsing **legally obtained** adult video collections stored on your local filesystem. By using this software, you acknowledge that:

- All media managed by this application is stored **locally on your own computer**.
- You are solely responsible for ensuring the content you manage complies with all applicable laws in your jurisdiction.
- This project **does not provide, distribute, or link to any copyrighted or adult content**.
- The developers are not liable for any misuse of this software.

---

## 🤖 AI Creation Statement

This project was developed with the assistance of **AI coding agents** throughout the entire development lifecycle including architecture design, code generation, debugging, and deployment scripting. All AI-generated code was reviewed, tested, and approved by a human developer before being committed to the repository.

---

## ✨ Features

### 📀 Media Library
- **NFO scanning** — Import movies from `.nfo` metadata files and sibling poster/fanart images (supports `<num>`/`<uniqueid>`/`<id>`/`<premiered>` and resilient year/runtime parsing)
- **No-NFO / FC2 / local video support** — Case-insensitive and extended ID recognition (numeric prefixes, underscores, FC2 variants, and uncoded local videos) across `.mp4/.mkv/.avi/.wmv/.mov/.m4v/.ts/.webm/.flv/.mpg/.mpeg/.rmvb`; fallback to filename titles and lazily captured first-frame covers
- **One-click Auto-Diagnostics & Self-Repair** — Built-in web diagnostics button (top navbar, Settings, empty library, and video player) to detect and repair broken/moved/drive-changed video locations, unindexed newly added videos, quoted paths, mismatched poster/fanart paths, unsynced resume progress, and orphaned metadata, plus scan safety guards against unmounted drives
- **Virtual-scrolled grid** — Browse large libraries smoothly (react-virtuoso)
- **Blurhash placeholders** — Blurred loading placeholders for posters
- **Responsive columns** — 2–6 columns adapting to window width
- **Hover preview** — Animated overlays with play button and metadata
- **Global search** — Command-palette search (`/`) matching 番号 or title
- **Favorites & quick actions** — Toggle movie favorites from detail/player, display ratings, open containing folder in Explorer

### 🔍 Advanced Filtering
- **Multi-dimensional filters** — Genres, tags, directors, studios, cup size; filter by actor from actor pages
- **Range sliders** — Actor height and actor age
- **Sorting** — Date added, year, title, rating, play count (asc/desc)
- **AND/OR mode** — Switch between intersection and union matching
- **Saved filter presets** — Save and reload commonly used filter combinations
- **Active filter bar** — Remove individual filters with one click
- **Right-panel push-in** — Filter panel pushes content aside instead of overlaying

### 🎥 Built-in Video Player
- **ArtPlayer 5.4 (desktop)** — Full-featured HTML5 player with H.265/HEVC detection
- **Native `<video>` (iOS/iPadOS)** — System player with AirPlay, PiP and HEVC support
- **Thumbnail previews** — FFmpeg-generated sprite sheet + WebVTT thumbnails shown while hovering the progress bar (configurable)
- **Keyboard shortcuts** — Space (play/pause), ←→ (seek), F (fullscreen), Esc (back)
- **Subtitle support** — Auto-detects `.srt` / `.ass` / `.vtt`; converts to WebVTT with encoding detection
- **Playback history** — Records watch time, progress and completion percentage
- **Resume playback** — Prompt to resume from where you left off
- **Same-actor recommendations** — Discover more films from the same actress below the player

### 📊 Statistics & Watchlist
- **Summary cards** — Total movies, total plays/time, actors, average rating
- **Top charts** — Most-watched actors, genres and studios (Recharts bar chart)
- **30-day trend** — Daily playback activity (line chart)
- **GitHub-style heatmap** — Year-round playback activity visualization
- **WatchedMovies snapshot** — Watchlist that survives movie deletion (只增不减); dedicated watchlist page with sorting/filtering and `.xlsx` export

### 👤 Actor Browser
- **Photo grid & profile pages** — Browse actors with local photos and detailed profiles
- **Click to filter** — Jump to the library filtered by that actor
- **Body metrics** — Height, cup size, measurements and ratings from scraped data
- **Avatar sync** — Auto-download missing avatars from the gfriends avatar library and clean removed actors' photos
- **Favorite stats** — Actor profile shows the favorite count of that actor's movies

### 🧰 Toolbox
- **关注与更新（NewMovie）** — Manage followed stars (manual add, actor-library picker, import from NewMovie `config.yaml` / `javbus_stars.md`), scan JavBus for new releases via Playwright (system Chrome/Edge preferred), group results by star and open batches in the browser
- **JavSP 刮削** — Multi-site metadata scraping with vendored JavSP; separate scan directory / library directory, selectable crawlers for normal/FC2/CID, proxy/timeout/retry settings, live progress/log console/stop, result table
- **Automatic move & import** — Scraped movies are moved to `<libraryDirectory>/<actress or #未知女优>/[<ImdbId>] <title>/` (with NFO/images/subtitles) and inserted/updated in the database automatically; poster is cropped from fanart at JavSP's default 1.42 ratio

### 📱 Remote Access
- **HTTPS + HTTP dual ports** — HTTPS:5000 for pages/API, HTTP:5001 for media (Android Chrome self-signed certificate compatibility)
- **Token auth** — `X-Auth-Token` header + `?token=` query dual-channel; 30-day tokens with auto-renewal
- **Local network** — Local IP requests bypass auth; remote devices sign in via `/login`
- **Password & sessions management** — Set/change access password, view and revoke sessions

### 💾 Data Backup
- **Export / Import (Settings page)** — Single JSON backup file containing:
  - Stats & watch data: full playback history (`PlaybackHistories`) and watchlist snapshot (`WatchedMovies`)
  - Toolbox configs: followed stars + last run date, JavSP settings
  - Overall settings: movie/actor photo directories, scan options, preview generation
- **Safe merge import** — Existing data is kept; playback histories are merged with duplicate detection, histories for movies not in the library are skipped while watchlist snapshots are still imported (shown as removed), followed stars merge by JavBus UID, settings/JavSP config overwrite
- **Excluded from backups** — Access password hash, access tokens/sessions, legacy `JavSP:*` keys and remote-access `appsettings.json` config

### 🎨 User Experience
- **Three theme modes** — Light, Dark, and System-following
- **Shuffle play** — Fisher-Yates shuffle through your entire collection
- **Toast notifications** — Non-intrusive feedback for all actions
- **Scroll position restoration** — Browser back returns to where you left off
- **Fully localized UI** — Chinese interface throughout, mobile-friendly layouts

### ⚙️ Backend
- **ASP.NET Core Web API (.NET 9)** — Controllers → Services → EF Core 9 → SQLite
- **SQLite database** — Zero-configuration, single-file database; schema initialized by `EnsureCreated()` + idempotent startup patches (`DatabaseInitializer`)
- **HTTP Range streaming** — Efficient video streaming with seek support
- **Actor info scraping** — Auto-fetch actor profiles and measurements
- **Thumbnail generation** — FFmpeg/FFprobe sprite sheets, WebVTT and first-frame covers
- **Internal Python engine** — Subprocess JSONL protocol (`Scraper/Engine/engine.py`) driving NewMovie scans and JavSP scraping without blocking the .NET process
- **WPF tray shell** — `jav-manager-tray` starts the API, waits for health check, then opens the browser

---

## 🚀 Quick Start (for Users)

### Prerequisites
- Windows 10/11 (x64)
- A movie directory organized with `.nfo` metadata files (no-NFO/FC2 files are also supported)
- A web browser (Chrome, Edge, or Firefox recommended)
- Optional: FFmpeg/FFprobe on PATH or in common install locations (auto-detected) for progress-bar preview thumbnails and first-frame covers

### Installation

1. Download the latest `publish.zip` from [Releases](https://github.com/cheeemmms/JAV_MovieManager_v2/releases)
2. Extract to any folder (e.g., `D:\JAV_MovieManager\`)
3. Double-click `jav-manager-tray.exe`
4. The application will appear in your system tray — it opens your default browser automatically

### First-Time Setup

1. Open the browser to `http://localhost:5000` (or `https://localhost:5000` when Remote Access is enabled)
2. Click **设置 (Settings)** in the navigation bar
3. Enter your **影片目录 (Movie Directory)** path (where your `.nfo` files live)
4. Click **开始扫描 (Scan)** to import your library
5. Wait for the scan to complete — your movies will appear on the home page

### Port Configuration

The default port is `5000`. To change it, edit `api/appsettings.json`:

```json
{
  "ApiSettings": {
    "Urls": "http://localhost:5000"
  },
  "RemoteAccess": {
    "Enabled": true,
    "Port": 5000,
    "UseHttps": true
  }
}
```

When `RemoteAccess:Enabled` is `true`, the API binds HTTPS on `RemoteAccess:Port` (5000) and HTTP media on `Port + 1` (5001).

---

## 🔄 Updating (for Users)

When a new version is released, follow these steps to update while keeping your database and settings:

1. **Close the application** — Right-click the tray icon → Exit
2. **Download** the new version zip from [Releases](https://github.com/cheeemmms/JAV_MovieManager_v2/releases)
3. **Extract** the new version to a **separate temporary folder** (e.g., `D:\temp\jav-manager-new\`)
4. **Open PowerShell** in your current install folder (Shift+Right Click → "Open PowerShell window here")
5. Run the update script:
   ```powershell
   powershell -ExecutionPolicy Bypass -File update.ps1 -NewVersionPath D:\temp\jav-manager-new
   ```
6. Type `yes` when prompted
7. Restart `jav-manager-tray.exe`

The script automatically preserves your `api\Data\` (database) and `api\Logs\` directories. You can also back up your watch records, toolbox configs and settings as JSON from **Settings → 数据备份** before/after updating.

### Reset Database

To start fresh (delete all movies, history, and settings):

```powershell
# Close the application first
Remove-Item publish\api\Data\jav-manager.db
# Restart — a new empty database will be created automatically
```

---

## 🛠 Development Setup

### Prerequisites
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js 20+](https://nodejs.org/)
- [npm](https://www.npmjs.com/) (included with Node.js)
- Optional for Toolbox: Python 3.10–3.12 with a local venv at `Scraper/JavSP/.venv` (install JavSP requirements plus `playwright`, `beautifulsoup4`, `arrow`), and Chrome/Edge for NewMovie scans. The venv is git-ignored and must be set up per machine.
- Optional: FFmpeg/FFprobe for preview thumbnails

### Clone & Install

```bash
git clone https://github.com/cheeemmms/JAV_MovieManager_v2.git
cd JAV_MovieManager_v2

# Install frontend dependencies
cd jav-manager-web
npm install

# Return to project root
cd ..
```

### Development Mode

Run the backend and frontend simultaneously in two terminals:

```bash
# Terminal 1: Start the API (SQLite database in jav-manager-api/Data)
cd jav-manager-api
dotnet run

# Terminal 2: Start the dev server (proxies /api and /images to port 5000)
cd jav-manager-web
npm run dev
```

Then open `http://localhost:5173` in your browser.

### Production Build

```powershell
pwsh -ExecutionPolicy Bypass -File build.ps1
```

The script builds the frontend, publishes the API to `publish/api`, copies `Scraper/` (including `Engine/` and `JavSP/.venv`), publishes the tray app to `publish/`, and copies `update.ps1`. Running instances of `jav-manager-api` / `jav-manager-tray` are stopped first to release file locks.

> **Note:** Restarting the tray app only picks up changes after `build.ps1` has published them — `dotnet build` / `npm run build` alone update only development artifacts (`bin/` and `jav-manager-api/wwwroot`).

Output is in `publish/` directory:

```
publish/
├── jav-manager-tray.exe     # Desktop tray application
├── update.ps1               # User update script
└── api/
    ├── jav-manager-api.exe  # Backend server
    ├── wwwroot/             # Frontend static files
    ├── *.dll                # .NET assemblies
    ├── Scraper/             # Internal Python engine + vendored JavSP + venv
    ├── Data/                # SQLite database (preserved on build/update)
    ├── Logs/                # Serilog logs (preserved on build/update)
    └── Certs/               # Self-signed HTTPS certificate (preserved on build)
```

### Code Quality

```bash
# Frontend type check + production build + lint
cd jav-manager-web
npm run build
npm run lint

# Backend build check
cd jav-manager-api
dotnet build
```

There is no automated test suite yet (MVP phase); verify changes with the commands above and manual checks.

---

## 📁 Project Structure

```
JAV_MovieManager_v2/
├── jav-manager-api/               # .NET 9 Backend
│   ├── Controllers/               # REST API endpoints
│   ├── Services/                  # Business logic (movie query/scan, stats, stream, toolbox)
│   │   ├── Thumbnails/            # FFmpeg runner / sprite sheet generation
│   │   ├── Subtitles/             # SRT/ASS → WebVTT conversion
│   │   └── Toolbox/               # Internal engine bridge, JavSP/NewMovie task services
│   ├── Models/                    # Entity models & DTOs
│   ├── Data/                      # EF Core DbContext & Migrations
│   ├── Infrastructure/            # DatabaseInitializer, CertificateInitializer
│   ├── Middleware/                # Token auth, rate limiting
│   ├── Scraper/
│   │   ├── Engine/engine.py       # Internal Python engine (JSONL protocol)
│   │   └── JavSP/                 # Vendored JavSP + local .venv (git-ignored)
│   └── Program.cs                 # Application entry point
│
├── jav-manager-web/               # React 19 Frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── movies/            # MovieGrid, MovieCard, MovieDetail, BlurhashImage
│   │   │   ├── player/            # VideoPlayer, ArtPlayerWrapper, NativeVideoPlayer
│   │   │   ├── filter/            # FilterPanel, SearchBar, Dimension/Body/Sort sections, SavedFilters
│   │   │   ├── dashboard/         # StatCards, TopChart, TrendChart, Heatmap, Watchlist
│   │   │   ├── actors/            # ActorGrid, ActorDetail, ActorProfile, ActorMoviesSection
│   │   │   ├── toolbox/           # ToolboxPage, RecruitPanel, JavSpPanel
│   │   │   ├── settings/          # SettingsViewer, MovieLibraryCard, DataBackupCard, RemoteAccessPanel
│   │   │   ├── auth/              # LoginPage
│   │   │   ├── layout/            # AppLayout, Navbar, NfoModeToggle, ScrollToTop
│   │   │   └── ui/                # shadcn/ui base components
│   │   ├── services/              # API hooks (TanStack Query)
│   │   ├── stores/                # Zustand stores
│   │   ├── hooks/                 # Custom React hooks
│   │   ├── lib/                   # Constants, storage, auth token, filter request, export helpers
│   │   └── types/                 # TypeScript type definitions
│   └── vite.config.ts             # build.outDir → ../jav-manager-api/wwwroot
│
├── jav-manager-tray/              # WPF System Tray App
│   └── MainWindow.xaml.cs         # Tray icon + API lifecycle
│
├── build.ps1                      # One-click production build
├── update.ps1                     # User-side update script
└── memory-bank/                   # Development documentation
    ├── architecture.md
    ├── tech-stack.md
    ├── issues.md
    └── Maintenance/               # plans.md, changelog.md
```

### Frontend Routes

| Route | Description |
|---|---|
| `/` | Media library grid (filtering, search, shuffle) |
| `/movie/:imdbId` | Movie detail |
| `/play/:imdbId` | Video player + same-actor recommendations |
| `/actors`, `/actor/:name` | Actor list / actor detail |
| `/toolbox` | Toolbox: 关注与更新 / JavSP 刮削 |
| `/dashboard` | Statistics dashboard |
| `/dashboard/watchlist` | Watchlist table (sort/filter/export xlsx) |
| `/settings` | Movie library, data backup, remote access |
| `/login` | Remote access login |

---

## 🗄️ Database

The project uses a single-file SQLite database located at `publish/api/Data/jav-manager.db` (or `jav-manager-api/Data/jav-manager.db` in development).

### Core Tables
| Table | Description |
|---|---|
| `Movies` | Film metadata (番号 PK, title, year, poster/fanart, file path, play stats, `HasNfo`) |
| `Actors` | Actor profiles (body metrics, ratings) |
| `Genres` / `Tags` | Classification labels |
| `MovieActors` / `MovieGenres` / `MovieTags` | Many-to-many relationships |
| `PlaybackHistories` | Detailed playback history (start/end time, duration, completion %) |
| `WatchedMovies` | Watchlist snapshot (title/actors/counts/times), no FK — survives movie deletion |
| `FollowedStars` | Toolbox followed stars (name, JavBus UID unique) |
| `RecruitScanResults` | Latest NewMovie scan results |
| `UserSettings` | Key-value application settings and toolbox configs |
| `AccessTokens` | Remote access session tokens (hashed) |

### Schema Changes

On startup `Program.cs` calls `DatabaseInitializer.Initialize(db)`: `EnsureCreated()` followed by idempotent SQL patches/backfills for schema additions (e.g., `Movies.HasNfo`, `WatchedMovies`, toolbox tables). EF Core Migrations currently keep only `InitialCreate`; new schema changes should follow this pattern (or add a formal migration for fresh databases):

```bash
cd jav-manager-api
dotnet ef migrations add MigrationName
dotnet ef database update
```

---

## ⚠️ Known Issues

- **H.265/HEVC** — Some browsers (especially Chromium-based on Windows) may not support HEVC hardware decoding. A warning banner will be displayed if detected; iOS/iPadOS uses the native player which supports HEVC.
- **Toolbox environment** — NewMovie scanning requires Chrome/Edge (or Playwright Chromium). The JavSP `.venv` is not tracked by git; a fresh environment must install its dependencies (plus `playwright`, `beautifulsoup4`, `arrow`).
- **No automated tests** — Verification relies on `npm run build`, `npm run lint`, `dotnet build` and manual checks.

---

## 📄 License

This project is licensed under the **GNU General Public License v3.0**. See [LICENSE](LICENSE) for the full text.

Original project [JAV_MovieManager](https://github.com/4evergaeul/JAV_MovieManager) by [@4evergaeul](https://github.com/4evergaeul). Vendored JavSP is distributed under its own GPL-3.0 + Anti-996 terms.

---

<p align="center">
  <sub>Built with ❤️ (and a lot of AI assistance) in 2026</sub>
</p>
