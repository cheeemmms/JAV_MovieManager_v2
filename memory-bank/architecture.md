# 项目架构

> 项目路径：`D:\Personal_file\VibeCoding\Program\JAV_MovieManager_v2`
> 最后同步：2026-12-27

---

## 一、总体架构

```
┌──────────────────────────────────────────────────────┐
│                  jav-manager-tray                      │
│                 (WPF 系统托盘壳)                         │
│  启动 → 隐藏窗口 → 启动 API → 健康检查 → 打开浏览器        │
└──────────────────┬───────────────────────────────────┘
                   │ 启动/管理
┌──────────────────▼───────────────────────────────────┐
│                 jav-manager-api                        │
│              (.NET 9 Web API + EF Core 9)              │
│  ┌───────────┐ ┌────────────────┐ ┌────────────────┐ │
│  │Controllers│ │    Services    │ │   Data Layer   │ │
│  │ Movies    │ │ MovieService   │ │ AppDbContext   │ │
│  │ Stream    │ │ MovieQuery     │ │ SQLite DB      │ │
│  │ Actors    │ │ FileScanner    │ │ + 启动期幂等    │ │
│  │ Stats     │ │ WatchedMovie   │ │   SQL 补表      │ │
│  │ History   │ │ ActorAvatar    │ │                │ │
│  │ Settings  │ │ PreviewThumb   │ │                │ │
│  │ Auth      │ │ Stream/Stats   │ │                │ │
│  │ Toolbox*  │ │ Toolbox*       │ │                │ │
│  └───────────┘ └───────┬────────┘ └────────────────┘ │
│  Infrastructure: DatabaseInitializer / Certificate    │
│                        │ 内部 JSONL 事件协议（子进程）    │
│              ┌─────────▼────────────────────────────┐ │
│              │ Scraper/Engine/engine.py             │ │
│              │  - newmovie_scan（NewMovie 关注更新）  │ │
│              │  - javsp_scan（JavSP 多站点刮削）      │ │
│              │ 依赖 JavSP + 便携 Runtime（python）    │ │
│              └──────────────────────────────────────┘ │
└──────────────────┬───────────────────────────────────┘
                   │ HTTP REST API
┌──────────────────▼───────────────────────────────────┐
│                  jav-manager-web                       │
│           (React 19 + Vite 8 + TypeScript 6)           │
│  ┌─────────────────────────────────────────────────┐  │
│  │ Zustand: filter / theme / player / shuffle      │  │
│  │ TanStack Query (API 缓存)                        │  │
│  │ React Router: 影片/演员/工具箱/统计/设置 ...      │  │
│  ├──────────┬──────────┬──────────┬───────────────┤  │
│  │ MovieGrid│ Player   │Dashboard │ Settings       │  │
│  │ MovieDetail│ArtPlayer│Watchlist│ RHF + Zod      │  │
│  │ Actors   │iOS <video>│ Recharts │ Remote Access  │  │
│  │ 工具箱: 关注与更新 / JavSP 刮削（运行+设置）          │  │
│  └──────────┴──────────┴──────────┴───────────────┘  │
└───────────────────────────────────────────────────────┘
```

---

## 二、项目目录结构

```
JAV_MovieManager_v2/
├── jav-manager-api/                    # .NET 9 后端
│   ├── Controllers/
│   │   ├── MoviesController.cs         # 影片查询/筛选/搜索/扫描/收藏/打开文件夹/删除
│   │   ├── StreamController.cs         # 视频流（Range）+ 字幕 + 预览
│   │   ├── ActorsController.cs         # 演员 + 头像同步
│   │   ├── GenresController.cs
│   │   ├── TagsController.cs
│   │   ├── DirectorsStudiosController.cs # 导演 + 片商两个 Controller 类
│   │   ├── StatsController.cs          # Dashboard + watchlist
│   │   ├── HistoryController.cs        # 播放历史
│   │   ├── SettingsController.cs       # KV 设置 + 远程访问管理
│   │   ├── ImageController.cs          # 海报/背景/演员头像（无 NFO 懒截首帧）
│   │   ├── DataController.cs           # 数据备份导出/导入（统计观看数据+工具箱配置+整体设置）
│   │   ├── DiagnosticsController.cs    # 片库自动体检与一键修复（视频路径自愈/新视频入库/封面/环境）
│   │   ├── AuthController.cs           # Token 认证
│   │   ├── ToolboxRecruitController.cs # 工具箱：关注名单/新作检查
│   │   └── ToolboxJavspController.cs   # 工具箱：JavSP 设置/验证/运行/日志
│   ├── Services/
│   │   ├── MovieService.cs             # 影片导入/upsert/删除（回收站+关联文件）/清理孤儿
│   │   ├── MovieQueryService.cs        # 查询/筛选/搜索/排序/映射
│   │   ├── FileScannerService.cs       # NFO 扫描 + 无 NFO 孤儿视频兜底
│   │   ├── WatchedMovieService.cs      # 观影片单快照
│   │   ├── ActorService.cs
│   │   ├── ActorAvatarSyncService.cs   # gfriends 头像同步
│   │   ├── ScrapeService.cs            # 演员信息爬取（minnano-av.com）
│   │   ├── PreviewThumbnailService.cs  # 雪碧图/VTT/首帧封面
│   │   ├── StreamService.cs            # 流/字幕/预览包装（含视频路径实时自愈与跨盘符重定位）
│   │   ├── LibraryDiagnosticsService.cs # 片库与环境体检、批量自愈修复与单影片定位修复
│   │   ├── StatsService.cs
│   │   ├── SettingsStore.cs            # UserSettings KV 统一读写
│   │   ├── PasswordHasher.cs           # 密码哈希辅助
│   │   ├── NetworkHelper.cs
│   │   ├── XmlProcessor.cs
│   │   ├── Thumbnails/FfmpegRunner.cs  # FFmpeg 定位/时长/执行/进度
│   │   ├── Subtitles/SubtitleConverter.cs # SRT/ASS→VTT + 编码检测
│   │   └── Toolbox/
│   │       ├── ToolboxEngine.cs        # 启动 Python 引擎 + JSONL 流解析
│   │       ├── ToolboxRecruitService.cs # NewMovie 关注更新后台任务
│   │       ├── ToolboxJavspService.cs  # JavSP 刮削任务/日志/自动移动入库
│   │       └── ToolboxSettingsHelper.cs # Toolbox KV 设置读写/迁移/代理归一化
│   ├── Infrastructure/
│   │   ├── DatabaseInitializer.cs      # EnsureCreated + 幂等补列/补表/回填
│   │   └── CertificateInitializer.cs   # 自签 HTTPS 证书
│   ├── Middleware/ (TokenAuth / RateLimit)
│   ├── Models/
│   │   ├── Movie / Actor / Genre / Tag / MovieActor / MovieGenre / MovieTag
│   │   ├── PlaybackHistory / WatchedMovie / FollowedStar / RecruitScanResult
│   │   ├── AccessToken / UserSettings
│   │   └── DTOs/ (MovieViewModel, FilterRequest/Response, StatsResponse,
│   │              WatchlistItemDto, ToolboxDtos, ...)
│   ├── Data/
│   │   ├── AppDbContext.cs
│   │   └── Migrations/                 # 仅 InitialCreate
│   ├── Scraper/
│   │   ├── Engine/engine.py            # 内部抓取引擎（统一 JSONL 协议）
│   │   ├── JavSP/                      # vendored JavSP + config/data/image
│   │   │   └── bridge.py               # 旧版桥接脚本（已弃用，无调用）
│   │   ├── Runtime/python/             # 便携 Python 3.11.9（embeddable，gitignore）
│   │   ├── prepare-runtime.ps1         # 生成便携运行时（uv 安装 + 自检）
│   │   └── requirements-runtime.txt    # 固定版本运行时依赖（40 包）
│   ├── appsettings.json
│   └── Program.cs                      # 组合根/DI/端口/中间件
│
├── jav-manager-web/                    # React 前端
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/ (button/card/checkbox/command/dialog/dropdown-menu/input/separator/slider)
│   │   │   ├── layout/ (AppLayout, Navbar, NfoModeToggle, ScrollToTop)
│   │   │   ├── toolbox/ (ToolboxPage, RecruitPanel, JavSpPanel)
│   │   │   ├── movies/ (MovieGrid, MovieCard, MovieDetail, MovieHeroSection,
│   │   │   │            MoviePlotSection, BlurhashImage)
│   │   │   ├── player/ (VideoPlayer, ArtPlayerWrapper, NativeVideoPlayer,
│   │   │   │            useMoviePlayback, usePreviewGeneration, useSameActorMovies)
│   │   │   ├── filter/ (FilterPanel, SortSection, DimensionSection, BodySection,
│   │   │   │            SectionHeader, useFilterOptions, ActiveFiltersBar,
│   │   │   │            SearchBar, SavedFilters)
│   │   │   ├── dashboard/ (Dashboard, StatCards, TopChart, TrendChart, Heatmap,
│   │   │   │              WatchlistSection, WatchlistPage)
│   │   │   ├── actors/ (ActorGrid, ActorDetail, ActorProfile, ActorMoviesSection)
│   │   │   ├── settings/ (SettingsViewer, MovieLibraryCard, DataBackupCard,
│   │   │   │             RemoteAccessPanel, settingsSchema, SettingsInputField, CheckboxField)
│   │   │   └── auth/ (LoginPage)
│   │   ├── hooks/ (useMediaQuery, usePlaybackRecording)
│   │   ├── services/ (api, filterApi, movieService, actorService, statsService,
│   │   │             settingsService, authService, toolboxService, dataService)
│   │   ├── stores/ (filterStore, themeStore, playerStore, shuffleStore)
│   │   ├── lib/ (constants, storage, authToken, filterRequest, actorUtils,
│   │   │          scrollRestore, watchlistExport, utils)
│   │   ├── types/ (movie, actor, filter, stats)
│   │   ├── App.tsx / main.tsx / index.css
│   ├── vite.config.ts                  # build.outDir → ../jav-manager-api/wwwroot
│   └── package.json
│
├── jav-manager-tray/                   # WPF 托盘壳
├── memory-bank/                        # 设计/状态文档
├── build.ps1 / update.ps1              # 构建发布脚本
└── publish/                            # 发布产物（publish/api + tray + update.ps1）
```

> 2026-12-19 已完成一轮去冗余重构：拆分了 Settings/VideoPlayer/FilterPanel/MovieDetail/ActorDetail 及后端大 Service；Controller/Service 统一 primary constructor；前端 UI 去掉无用 forwardRef；删除 PlayList 模型及多处死代码。

---

## 三、数据库 Schema

> 实际建表方式：`Program.cs` 启动时调用 `DatabaseInitializer.Initialize(db)`：
> `EnsureCreated()` + `EnsureSchemaColumns`/`BackfillHasNfo`/`EnsureWatchedMovieTable`/`BackfillWatchedMovies`/`EnsureToolboxTables`（全部幂等 SQL）。
> EF Core Migrations 仅保留 `20260502143954_InitialCreate`。

### 3.1 Movie

| 字段 | 说明 |
|---|---|
| ImdbId (PK, TEXT) | 番号；FC2 通常为 `FC2-PPV-xxxxxxx` |
| Title / Plot / Year / Runtime / Director / Studio | 元数据 |
| PosterFileLocation / FanArtLocation | poster/fanart 路径 |
| MovieLocation | 视频路径（多个用 `\|` 分隔） |
| DateAdded / ReleaseDate | 入库/发行日期 |
| PlayedCount / LastPlayedAt / Progress | 播放统计与续播 |
| Rating / Favorite | 评分/收藏 |
| HasNfo (INTEGER) | 是否有 NFO；前端骑兵/步兵分类依据 |

### 3.2 Actor / Genre / Tag / 关联表

- Actor: Id, Name(UNIQUE), DateofBirth, Height("165cm"), Cup("D Cup"), Bust, Waist, Hips, Looks, Body, SexAppeal, Overall, LastUpdated, Favorite
- Genre / Tag: Id, Name(UNIQUE)
- Director / Studio: Movie 字段，无独立表
- MovieActors / MovieGenres / MovieTags：Id, ImdbId, ActorId/GenreId/TagId
- `PlayList` / `PlayListItem` 模型已删除（旧库中可能残存同名表，无 API 使用）

### 3.3 PlaybackHistory

Id, MovieId(FK→Movie.ImdbId), StartedAt, EndedAt, Duration, Percentage, CreatedAt；索引 MovieId/StartedAt。

### 3.4 WatchedMovie（观影片单快照）

ImdbId(PK), Title, Actors(", " 分隔), PlayCount, TotalDurationSec, FirstWatchedAt, LastWatchedAt。
- 与 Movie 无外键，影片删库后保留；播放开始 upsert 并 `PlayCount+1`，进度上报按时长差值累加；启动时从 PlaybackHistory `INSERT OR IGNORE` 回填。

### 3.5 FollowedStar（工具箱·关注老师）

| 字段 | 说明 |
|---|---|
| Id | PK, AUTOINCREMENT |
| Name | 老师/演员名 |
| JavbusId | JavBus UID（唯一索引，存小写） |
| CreatedAt | 创建时间 |

库内联动不存冗余：查询时按 `Name` 关联 `Actors`，实时计算 `InLibrary` 与 `MovieCount`。

### 3.6 RecruitScanResult（工具箱·最近一次新作）

Id(PK), StarName, StarId, ImdbId, Title, ReleaseDate, Url, ScannedAt。
每次检查更新成功完成后清空旧记录并写入本轮结果；页面刷新可回看。

### 3.7 其它

- UserSettings: Key(UNIQUE)/Value；AccessToken: Id, TokenHash, CreatedAt, ExpiresAt, LastActiveAt, UserAgent。

---

## 四、API 接口设计

Base URL: `http://localhost:5000/api`（Remote Access 开启为 `https://0.0.0.0:5000/api`）。

### 4.1 影片 `/api/movies`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/movies?sortBy=&sortOrder=` | 所有影片 |
| GET | `/api/movies/{imdbId}` | 详情（含 Actor/Genre/Tag） |
| GET | `/api/movies/recent?days=&limit=` | 最近添加 |
| GET | `/api/movies/years` / `favorites` | 年份 / 收藏 |
| POST | `/api/movies/filter` | 统一筛选（分页） |
| POST | `/api/movies/search` | 搜索番号/标题（小写折叠、单字可搜） |
| POST | `/api/movies/scan` | 触发 NFO 扫描入库（Settings 页仍保留手动扫描） |
| POST | `/api/movies/favorite/{imdbId}` | 切换收藏 |
| POST | `/api/movies/{imdbId}/open-folder` | 资源管理器定位文件 |
| DELETE | `/api/movies/{imdbId}` | 删除影片：视频及可确认归属的 NFO/海报/fanart/字幕/`.preview/<id>-*` 移入 Windows 回收站，成功后再删 DB 记录并清理孤儿；非固定磁盘或文件失败返回 409 且保留 DB 记录（共享目录只删除明确归属文件，空影片目录/空 `.preview` 移除） |

统一筛选 `FilterRequest` 关键字段：`searchTerm, actors, genres, tags, directors, studios, yearFrom/To, heightFrom/To, cups, ageFrom/To, ratingFrom, playedMin/Max, favoriteOnly, nfoMode(all|withNfo|noNfo), isAndOperator, sortBy(dateAdded|title|year|rating|playcount), sortOrder, page, pageSize`。筛选面板提供“仅看收藏”一键开关，已激活筛选条可移除该条件，已保存筛选会自动保存/恢复 `favoriteOnly`。

### 4.2 视频流 `/api/stream`

`GET /api/stream/{imdbId}`（Range）、`/info`、`/subtitle`（统一 WebVTT）、`/preview.vtt`、`/preview.jpg`、`/preview-info`、`/preview-status`。

### 4.3 图片 `/api/image`

`/poster/{imdbId}`（无 NFO 无封面时懒截视频首帧）、`/fanart/{imdbId}`、`/actor/{name}`。

- `/poster`、`/fanart` 在数据库路径不存在时按影片目录回退查找 `poster.jpg`/`fanart.jpg`、`{ImdbId}-poster.jpg`/`{ImdbId}-fanart.jpg` 或文件名含 `poster`/`fanart` 的图片，找到后回写数据库路径自愈（兼容旧库无番号命名与引擎临时命名）。

### 4.4 演员 / 统计 / 历史 / 设置/认证 / 元数据

- Actors: GET `/api/actors?search=`、GET `/{name}`、GET `/{name}/stats`、GET `/favorites`、`/local`、POST `/filter`、POST `/favorite/{name}`、POST `/scrape`、POST `/sync-avatars`
- Stats: GET `/api/stats/dashboard`、GET `/api/stats/watchlist?filter=all|inLibrary|deleted`
- History: POST `/api/history`、PATCH `/api/history/{id}`、GET `/api/history/movie/{imdbId}`
- Settings: GET `/api/settings`、GET `/{key}`、PUT `/api/settings`、PUT `/password`、GET `/remote-access`、GET `/network-info`、GET/DELETE `/sessions[/{id}]`
- Auth: POST `/set-password`、POST `/login`、POST `/change-password`、GET `/status`、POST `/revoke-all`
- 元数据: GET `/api/genres`、`/api/tags`、`/api/directors`、`/api/studios`

### 4.5 工具箱 `/api/toolbox/...`

**关注与更新（NewMovie）** `/api/toolbox/recruit`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/stars` | 关注老师列表，含 `inLibrary`/`movieCount`（实时关联 Actors/MovieActors） |
| POST | `/stars` | `{name, javbusId}` 新增；UID 小写去重，重复返回 409 |
| DELETE | `/stars/{id}` | 删除关注老师 |
| POST | `/import` | `{content?}` 解析 NewMovie `config.yaml` 的 `- {name, id}` 或 `javbus_stars.md` 表格；`{stars?}` 也支持；按 UID 去重 |
| POST | `/scan` | `{startDate}` 启动检查（空则用上次日期）；无名单 400；运行中 409；返回 202 |
| POST | `/stop` | 停止当前检查任务 |
| GET | `/status` | `{ lastRunDate, progress }`；progress.status: idle/running/done/stopped/failed |
| GET | `/results` | 最近一次检查结果 `{scannedAt, items[]}` |
| POST | `/open` | `{urls[]}` 由本地服务端 `UseShellExecute` 在默认浏览器打开（仅允许 javbus.com 域名，最多 60 个） |

**JavSP 刮削** `/api/toolbox/javsp`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET/PUT | `/settings` | `ToolboxJavspSettings`（存 `Toolbox:JavSP:Settings` JSON） |
| POST | `/preview` | `{directory}` 验证扫描目录，返回 `{total, missingNfo}` |
| POST | `/run` | `{directory, force}` 启动后台刮削；运行中 409；返回 202 |
| POST | `/stop` | 终止当前引擎进程树 |
| GET | `/state?afterLog=N` | 状态/进度/累计计数/增量日志(`seq>N`)/结果列表 |

### 4.6 数据备份 `/api/data`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/data/export` | 导出 JSON 备份：`stats`（`PlaybackHistories` 明细 + `WatchedMovies` 片单快照）、`toolbox`（关注老师名单/上次检查日期 + `ToolboxJavspSettings`）、`settings`（整体 KV，排除 `AccessPassword`、旧 `JavSP:*`、`Toolbox:*`） |
| POST | `/api/data/import` | 合并导入：播放明细按 `MovieId+StartedAt+Duration+Percentage` 去重且仅导入影片仍在库的记录（不在库仅导入片单快照，显示为已删除）；`WatchedMovies` 按 `ImdbId` upsert；`FollowedStars` 按 `JavbusId` 去重合并；设置覆盖同名键；JavSP 设置/上次检查日期覆盖恢复。返回各类计数 `BackupImportResult` |

前端设置页「数据备份」卡片（`DataBackupCard`）提供 JSON 导出下载、选择文件校验、确认弹窗与导入结果提示；导入后刷新查询并重置设置表单。

### 4.6.1 自动检修与自愈 `/api/diagnostics`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/diagnostics/check` | 只读全面体检：目录/引号/盘符变动、失效视频路径及可寻回映射、未入库新视频、未同步 NFO、可自愈封面、续播进度失配、孤儿元数据与运行环境（SQLite/FFmpeg/Python/JavSP） |
| POST | `/api/diagnostics/repair` | 一键自动排查并修复：清理目录噪声/自动切换盘符、重定位失效视频路径、导入未入库新视频、补全 NFO 元数据、自愈封面路径、恢复续播进度与清理孤儿元数据；永久失联影片记录默认保留（安全模式），需显式勾选且全目录正常挂载才清理 |
| POST | `/api/diagnostics/repair/{imdbId}` | 单部影片即时检修定位：用于播放器或详情页打开文件夹报错时一键找回视频并刷新 |

### 4.7 Remote Access 安全模型

同前：本机 IP 免认证；外网/手机走 Token（`X-Auth-Token` header + `?token=` query 双通道），30 天有效、<7 天自动续期；密码存 `UserSettings.AccessPassword`=`salt:SHA256(password+salt)`；当前仓库 `appsettings.json` 为 `RemoteAccess.Enabled=true`（HTTPS:5000 + HTTP:5001）。

---

## 五、工具箱与内部 Python 引擎（当前主线）

### 5.1 架构原则

- **不再使用旧 NFO 桥接契约**：Python 只作为 JavM 内部引擎，输出 JSONL 事件/结构化元数据；数据库、任务、进度、移动文件、入库全部由 .NET 掌控。
- 旧 `ScraperController` / `JavScraperService` / 设置页 JavSP 卡片已删除；`Scraper/JavSP/bridge.py` 已无引用（仅作为历史文件保留）。
- 内部引擎：`Scraper/Engine/engine.py`，子进程执行（避免 JavSP import 副作用：覆盖 print、解析 argv、import 时固化配置）。
- 协议（stdout JSONL）：
  - `{"type":"log","level":...,"message":...}`
  - `{"type":"progress","phase":"star|movie","current":n,"total":N,"label":...}`
  - `{"type":"result", ...}`
  - `{"type":"done","summary":{...}}`
  - 错误 `{"type":"error","message":...}`；stderr 非 JSON 行按 warn/error 记入日志。
- 环境：`Scraper/Runtime/python/python.exe`（官方 Python 3.11.9 embeddable 便携运行时，可随程序目录移动；`python311._pth` 启用 `Lib\site-packages` 与 `import site`）。依赖由 `Scraper/prepare-runtime.ps1` 按 `Scraper/requirements-runtime.txt` 用 uv 安装（`playwright`、`beautifulsoup4`、`arrow` 等共 40 个运行时包，无开发工具）；`Runtime/` 被 gitignore，`build.ps1` 构建时自动生成并复制。`ToolboxEngine` 启动前做一次单例缓存自检（关键模块 import + `sys.prefix == sys.base_prefix`），子进程移除 `PYTHONHOME/PYTHONPATH`、设 `PYTHONNOUSERSITE=1`；TQDM 已静默。

### 5.2 关注与更新（NewMovie）

1. 前端导入/管理 `FollowedStars`；显示 `在库 · N 部` / `未入库`。
2. `POST /scan`：Controller 读取关注名单与 JavSP 设置里的 `proxyUrl`，`ToolboxRecruitService` 启动引擎 `newmovie_scan`（`stars`, `startDate`, `proxy`, `headless=true`, delay 3–7s）。
3. 引擎用 Playwright（动态探测系统 Chrome/Edge：注册表 App Paths 的 HKLM/HKCU 64/32 视图、PATH、`PROGRAMFILES`/`PROGRAMW6432`/`PROGRAMFILES(X86)`/`LOCALAPPDATA` 下的标准安装路径；不硬编码盘符/用户目录。未探测到则尝试 Playwright 自带 Chromium（包内未分发），仍失败时给出安装 Chrome/Edge 的明确错误）访问 `https://www.javbus.com/star/{uid}`，解析 `.movie-box` 标题/链接/日期，按截止日期过滤并排除 VR；输出结构化结果。
4. 完成后服务清空并写入 `RecruitScanResults`，更新 `Toolbox:Recruit:LastRunDate=今天`；`ToolboxRecruitService` 仅内存进度（重启丢失）。
5. 前端按老师分组展示，支持停止；点击“在浏览器打开本轮新作”由后端分批（前端每批 20 开）打开浏览器，避免浏览器弹窗拦截。

### 5.3 JavSP 刮削

设置 `ToolboxJavspSettings`（KV JSON）：

- `proxyUrl`（默认从旧 `JavSP:ProxyPort` 迁移生成 `http://127.0.0.1:<port>`）
- `timeoutSeconds=10`、`retry=3`、`sleepSeconds=1`
- `hardworking=true`、`downloadImages=true`、`highresCover=true`、`writeNfo=true`、`normalizeActressName=true`
- `normalCrawlers=[javbus,javdb,mgstage,prestige,jav321,avsox]`
- `fc2Crawlers=[fc2,javdb,avsox,javmenu,fc2ppvdb]`
- `cidCrawlers=[fanza]`
- `scanDirectory`：扫描目录（待整理/下载目录），默认空，运行页/设置页可填并持久化
- `libraryDirectory`：落盘目录，默认解析为 `MovieDirectory`（设置页“影片目录”）

运行流程：
1. `ToolboxJavspService.StartAsync(scanDir, force)`：读取设置并解析 `libraryDirectory`（为空则用 `MovieDirectory`）；用 `FileScannerService.ScanFiles(scanDir,-1,true)` 得到 targets `{imdbId, videoPath, hasNfo}`。
2. 启动引擎 `javsp_scan`（参数：`javspDir`、`targets`、`force`、`writeNfo`、`downloadImages`、`javsp` 设置覆盖）。
3. 引擎：读取 config.json -> `chdir(JavSP目录)` + `sys.path` 注入 -> 读取 `config.yml` 并与设置覆盖深度合并到临时 YAML（`proxy_server`、`timeout=PT{n}S`、`retry`、`selection`、`hardworking`、`sleep_after_scraping`、`normalize_actress_name`、`move_files=false`、`cover.highres`、`translator.engine=null`、`other.interactive/check_update/auto_update=false`）-> `sys.argv=['engine','-c',tempConfig]` 后导入 JavSP（confz 从 `-c` 读取配置）-> 静默 tqdm -> 配置 JSON 日志/print 捕获。
4. 每个 target：
   - `hasNfo && !force` → result skipped；
   - `queryId = get_id(videoPath) || imdbId`，`data_src=guess_av_type(queryId)`（解决 FC2 等远程番号与本地主键不同）；
   - 多线程并发调用该类型抓取源（优先 `parse_clean_data`，否则 `parse_data`），按字段合并出 `MovieInfo`；
   - 写 NFO：文件名 `{管理器ImdbId}.nfo`，标题首 token 用管理器 ImdbId，补齐 `<year>/<release>/<premiered>`，genres 同时写 `<genre>`/`<tag>`，actors 写子节点；
   - 下载图片：引擎临时写 `{ImdbId}-fanart.jpg` = 横版封面（`big_cover` 或 `cover`）；`{ImdbId}-poster.jpg` = 用 JavSP `get_cropper(Cfg().summarizer.cover.crop.engine)` 从 fanart 按默认比例 **1.42** 裁剪生成（修复过此前直接复制 fanart 的 bug）；临时文件 `.tmp` 保存需显式 `format="JPEG"`；引擎先按 `{ImdbId}-*` 临时落盘避免同目录多影片冲突，`ApplyResultsAsync` 最终移入/保留在落盘目录时统一改名为 `poster.jpg` / `fanart.jpg`（与旧库命名一致）；
   - result 返回字段：`imdbId, queryId, status, title, plot, releaseDate, duration, studio, director, genres[], actors[], posterPath, fanartPath, nfoPath, hasNfoWritten, error`。
5. .NET 流式更新进度/日志/结果；成功后 `ApplyResultsAsync`：
   - 对每个 ok 结果，若源视频不在 `libraryDirectory` 下：创建目标目录 `<libraryDirectory>/<女优或#未知女优>/[<ImdbId>] <标题>`（非法字符替换、目录名截断 80 字符），移动视频、同名字幕（`.srt/.ass/.vtt`）、poster/fanart/NFO；
   - 若源在落盘目录内：不移动；
   - 用 `MovieService.InsertMoviesAsync([...], false, forceUpdate:true)` **直接更新/插入数据库**（新影片自动入库，无需设置页手动扫描；不做任何删除/rescan）；
   - 日志记录“已移动到落盘目录”“已自动入库/更新 N 部影片的数据库记录”。
6. 任务状态/结果/日志保存在单例 `ToolboxJavspService`（内存，日志上限 3000 行，`_nextLogSeq` 跨运行递增；重启丢失）；`POST /stop` 杀进程树。

### 5.4 旧 JavSP 设置键

`JavSP:Enabled/ScanDirectory/PythonPath/CrawlerSelection` 等旧 KV 键不再被业务使用；仅 `JavSP:ProxyPort` 在新设置不存在时用于迁移代理地址。设置页仅保留影片库/扫描/头像/远程访问，不再包含 JavSP。

---

## 六、前端路由

| 路径 | 组件 | 说明 |
|---|---|---|
| `/` | MovieGrid | 媒体库主页（虚拟滚动 + 无限加载 + 滚动恢复） |
| `/movie/:imdbId` | MovieDetail | 详情（MovieHeroSection + MoviePlotSection） |
| `/play/:imdbId` | VideoPlayer | 播放（桌面 ArtPlayer；iOS 原生 `<video>`；同演员推荐） |
| `/actors` | ActorGrid | 演员列表 |
| `/actor/:name` | ActorDetail | 演员详情（ActorProfile + ActorMoviesSection） |
| `/toolbox` | ToolboxPage | 工具箱：关注与更新（RecruitPanel）/ JavSP 刮削（JavSpPanel） |
| `/dashboard` | Dashboard | 统计仪表盘 + 观影片单入口 |
| `/dashboard/watchlist` | WatchlistPage | 观影片单表格页（排序/筛选/导出 xlsx） |
| `/settings` | SettingsViewer | 影片库/扫描/头像同步/数据备份/远程访问 |
| `/login` | LoginPage | Remote Access 登录 |

顶栏顺序：**影片 · 演员 · 工具箱 · 统计 · 设置**。

### 工具箱前端

- `ToolboxPage.tsx`：顶部两个切换 `关注与更新` / `JavSP 刮削`；标题下无副标题。
- `RecruitPanel.tsx`：左侧关注老师名单（头像/UID/在库状态跳转/删除/添加/导入），右侧检查更新（日期选择、进度/停止）+ 本轮新作（按老师分组、手动按钮分批在浏览器打开）。
- `JavSpPanel.tsx`：
  - 运行：扫描目录（默认空，失焦/验证/开始自动持久化到设置）、验证目录、覆盖已有 NFO、开始/停止、进度条、日志窗口（级别着色/自动滚动/复制/清空视图）、结果表格；显示当前落盘目录提示。
  - 设置：网络（代理/超时/重试/间隔）、目录与行为（扫描目录/落盘目录默认影片目录、hardworking、下载图片、高清封面、写 NFO、统一女优名）、抓取源（normal/fc2/cid 多选）、保存。
- `toolboxService.ts`：API hooks + `useJavspRunner()`（800ms 轮询 `state?afterLog=` 增量日志，按 nextLogSeq 记录）。

---

## 七、关键约定

- **Movie PK**: `ImdbId` (string，如 `ABCD-123`、`FC2-PPV-xxxxxxx`)。
- **API_BASE**: 从 `@/lib/constants` 导入；图片/视频 URL 使用 `getMediaUrl()` 注入 token/Android HTTP 媒体通道。
- **API 请求**: 统一 `fetchJson`；storage 统一 `lib/storage.ts`（try-catch 安全）；token 统一 `lib/authToken.ts`。
- **筛选请求**: `createFilterRequest()` 默认工厂 + `filterMovies()` 单入口。
- **状态管理**: UI 状态 Zustand（filter/theme/player/shuffle），服务端数据 TanStack Query；`playerStore` 仅跟踪 currentImdbId。
- **数据库**: `DatabaseInitializer.Initialize` 内 EnsureCreated + 幂等补列/补表/回填；新增 schema 沿用此模式或补正式 migration。
- **表单**: React Hook Form 用 `Controller`/`FormProvider`（避免 React 19 `watch()` 问题）。
- **前端 UI 组件**: React 19 直接函数组件（无 forwardRef 包装）。
- **播放器**: 桌面 ArtPlayer；iOS/iPadOS `NativeVideoPlayer`；触屏跳过预览 toast。
- **滚动位置**: `ScrollToTop` 前进回顶；`scrollRestore` + MovieGrid/ActorGrid/ActorDetail 在 POP 时恢复。
- **ImdbId 正则**: `[A-Z]{4}-\d{3,}` + 宽松 `[A-Z]{3,5}-\d{2,5}` + FC2 `FC2-PPV-\d{4,}|FC2-\d{4,}`。
- **无 NFO / FC2**: `HasNfo=false`，文件名描述作标题，首帧懒加载作封面；扫描/刮削时保持旧库 ID 不被 FC2 查询号覆盖。
- **JavSP/NewMovie 引擎**: 必须子进程；代理写入合并后的临时 config（`network.proxy_server`）而非旧错误环境变量；设置修改需同步 `ToolboxJavspSettings`。
- **构建**: `build.ps1` 构建前端→调用 `Scraper/prepare-runtime.ps1` 生成/校验便携运行时→发布 API 到 `publish/api`（保留 Data/Logs/Certs）→复制 `Scraper/`（含 `Engine/`、`JavSP/`、`Runtime/`，并清理旧 `.venv` 与 `__pycache__`）→发布托盘/复制 update.ps1。
- **便携运行时注意**: `Scraper/Runtime/` 是构建生成目录（gitignore），不依赖本机安装的 Python/venv；`prepare-runtime.ps1` 需要 `uv`（缺失时明确报错），用 Python 3.11.9 官方 embeddable + 固定版本依赖，marker 按 Python 版本与依赖清单哈希跳过重复安装；直连 PyPI 慢时可通过 `-IndexUrl` 指定镜像。新环境首次构建需联网下载 embeddable zip 与依赖；旧 `JavSP/.venv` 已废弃删除。
- **无测试**: MVP 阶段，无自动化测试；改动用 `npm run build && npm run lint` 与 `dotnet build` 验证。
