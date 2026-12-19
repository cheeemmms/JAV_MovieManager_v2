# 项目架构

> 项目路径：`D:\Personal_file\VibeCoding\Program\JAV_MovieManager_v2`
> 最后同步：2026-12-19

---

## 一、总体架构

```
┌─────────────────────────────────────────────────────┐
│                  jav-manager-tray                     │
│                 (WPF 系统托盘壳)                        │
│  启动 → 隐藏窗口 → 运行后端API → 健康检查 → 打开浏览器     │
└──────────────────┬──────────────────────────────────┘
                   │ 启动/管理
┌──────────────────▼──────────────────────────────────┐
│                 jav-manager-api                       │
│              (.NET 9 Web API + EF Core 9)             │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │Controllers│  │  Services    │  │   Data Layer  │  │
│  │ Movies   │  │ MovieService │  │ AppDbContext  │  │
│  │ Stream   │  │ FileScanner  │  │   SQLite DB   │  │
│  │ Actors   │  │ JavScraper   │  │   (+ 启动期    │  │
│  │ Stats    │  │ WatchedMovie │  │    幂等补表)   │  │
│  │ History  │  │ ActorAvatar  │  │               │  │
│  │ Settings │  │ PreviewThumb │  │               │  │
│  │ Scraper  │  │ Stream/Stats │  │               │  │
│  │ Auth/Image│ │ Scrape/Actor │  │               │  │
│  └──────────┘  └──────┬───────┘  └───────────────┘  │
│                       │ 子进程（Python）              │
│              ┌────────▼────────┐                     │
│              │ Scraper/JavSP/  │  bridge.py + venv   │
│              │ (vendored 刮削器) │  写 NFO/封面/背景图  │
│              └─────────────────┘                     │
└──────────────────┬──────────────────────────────────┘
                   │ HTTP REST API
┌──────────────────▼──────────────────────────────────┐
│                  jav-manager-web                      │
│           (React 19 + Vite 8 + TypeScript 6)          │
│  ┌────────────────────────────────────────────────┐  │
│  │              Zustand Stores                     │  │
│  │  filterStore / themeStore / playerStore /      │  │
│  │  shuffleStore                                   │  │
│  ├────────────────────────────────────────────────┤  │
│  │          TanStack Query (API Layer)             │  │
│  ├────────────────────────────────────────────────┤  │
│  │            React Router (9 routes)              │  │
│  ├──────────┬──────────┬──────────┬──────────────┤  │
│  │ MovieGrid│  Player  │Dashboard │  Settings     │  │
│  │ FilterPanel│ArtPlayer│ Watchlist│  RHF + Zod   │  │
│  │ Virtuoso │ Native<video>(iOS) │  │  JavSP 刮削  │  │
│  │ MovieDetail│ 推荐影片 │ Recharts │  Remote Access│ │
│  └──────────┴──────────┴──────────┴──────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## 二、项目目录结构

```
JAV_MovieManager_v2/
├── jav-manager-api/                    # .NET 9 后端
│   ├── Controllers/
│   │   ├── MoviesController.cs         # 影片 CRUD + 筛选/搜索 + 扫描 + 打开文件夹
│   │   ├── StreamController.cs         # 视频流（Range）+ 字幕 + 缩略图预览/进度
│   │   ├── ActorsController.cs         # 演员 + 头像同步
│   │   ├── GenresController.cs         # 类型
│   │   ├── TagsController.cs           # 标签
│   │   ├── DirectorsStudiosController.cs # 导演 + 片商（两个 Controller 类）
│   │   ├── StatsController.cs          # 统计仪表盘 + 观影片单
│   │   ├── HistoryController.cs        # 播放历史
│   │   ├── SettingsController.cs       # 用户设置 + 远程访问管理
│   │   ├── ImageController.cs          # 封面/海报/演员头像
│   │   ├── AuthController.cs           # Token 认证（Remote Access）
│   │   └── ScraperController.cs        # JavSP 刮削触发 + 进度
│   ├── Services/
│   │   ├── MovieService.cs             # 影片业务逻辑（批量 upsert/筛选/搜索/排序）
│   │   ├── FileScannerService.cs       # NFO 扫描 + 无 NFO 孤儿视频兜底
│   │   ├── JavScraperService.cs        # JavSP 子进程调用 + 进度 + 完成后 rescan
│   │   ├── ActorAvatarSyncService.cs   # gfriends 演员头像同步
│   │   ├── WatchedMovieService.cs      # 观影片单快照表
│   │   ├── PreviewThumbnailService.cs  # FFmpeg 雪碧图 + VTT + 首帧封面
│   │   ├── StreamService.cs            # 视频流 + 字幕转换 + 预览图
│   │   ├── ActorService.cs             # 演员业务
│   │   ├── ScrapeService.cs            # 演员信息爬取（minnano-av.com）
│   │   ├── StatsService.cs             # 统计计算
│   │   ├── NetworkHelper.cs            # 局域网IP检测 + 端口转发检测
│   │   └── XmlProcessor.cs             # NFO 解析
│   ├── Middleware/
│   │   ├── TokenAuthMiddleware.cs      # Token 验证（header + query 双通道）
│   │   └── RateLimitMiddleware.cs      # 登录速率限制（5次/15分钟/IP）
│   ├── Models/
│   │   ├── Movie.cs / Actor.cs / Genre.cs / Tag.cs
│   │   ├── MovieActor.cs / MovieGenre.cs / MovieTag.cs
│   │   ├── PlaybackHistory.cs / WatchedMovie.cs
│   │   ├── PlayList.cs / PlayListItem.cs   # 模型保留，当前无 API 使用
│   │   ├── AccessToken.cs / UserSettings.cs
│   │   └── DTOs/ (MovieViewModel, ActorViewModel, FilterRequest,
│   │              WatchlistItemDto, StatsResponse, ScanResult...)
│   ├── Data/
│   │   ├── AppDbContext.cs
│   │   └── Migrations/                 # 仅 InitialCreate
│   ├── Scraper/JavSP/                  # vendored JavSP 刮削器
│   │   ├── bridge.py                   # 本项目新增桥接脚本
│   │   ├── javsp/ data/ image/ config.yml ...
│   │   └── .venv/                      # Python 3.11 独立虚拟环境
│   ├── appsettings.json
│   └── Program.cs
│
├── jav-manager-web/                    # React 前端
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                     # shadcn/ui 组件
│   │   │   ├── layout/ (AppLayout, Navbar, NfoModeToggle, ScrollToTop)
│   │   │   ├── movies/ (MovieGrid, MovieCard, MovieDetail, BlurhashImage)
│   │   │   ├── player/ (ArtPlayerWrapper, NativeVideoPlayer, VideoPlayer)
│   │   │   ├── filter/ (FilterPanel, ActiveFiltersBar, SearchBar,
│   │   │   │            SavedFilters, MultiSelect, ActorSearch)
│   │   │   ├── dashboard/ (Dashboard, StatCards, TopChart, TrendChart,
│   │   │   │              Heatmap, WatchlistSection, WatchlistPage)
│   │   │   ├── actors/ (ActorGrid, ActorDetail)
│   │   │   ├── settings/ (SettingsViewer)
│   │   │   └── auth/ (LoginPage)
│   │   ├── hooks/ (useMediaQuery, usePlaybackRecording)
│   │   ├── services/ (api, movieService, actorService, statsService,
│   │   │             settingsService, authService, filterService)
│   │   ├── stores/ (filterStore, themeStore, playerStore, shuffleStore)
│   │   ├── lib/ (constants, scrollRestore, utils)
│   │   ├── types/ (movie, actor, filter, stats)
│   │   ├── App.tsx / main.tsx / index.css
│   ├── vite.config.ts                  # build.outDir → ../jav-manager-api/wwwroot
│   └── package.json
│
├── jav-manager-tray/                   # WPF 托盘壳
│   ├── MainWindow.xaml.cs              # 隐藏窗口 + 启动/健康检查 API + 托盘菜单 + 打开浏览器
│   ├── App.xaml / App.xaml.cs
│   └── jav-manager-tray.csproj
│
├── memory-bank/                        # 设计/状态文档
├── build.ps1 / update.ps1              # 构建发布脚本
└── publish/                            # 发布产物
```

---

## 三、数据库 Schema

> 实际建表方式：`Program.cs` 启动时 `EnsureCreated()` + 启动期幂等 SQL 补列/建表/回填。
> EF Core Migrations 目前只有 `20260502143954_InitialCreate`；后续新增的 `Movies.HasNfo`、`WatchedMovies` 表由 `EnsureSchemaColumns` / `EnsureWatchedMovieTable` / `BackfillHasNfo` / `BackfillWatchedMovies` 维护（未新增 migration）。

### 3.1 Movie（影片）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| ImdbId | TEXT | PK | 番号，如 ABCD-123；FC2 如 FC2-PPV-xxxxxxx |
| Title | TEXT | | 影片标题（无 NFO 时为文件名描述） |
| Plot | TEXT | | 简介 |
| Year | INTEGER | | 发行年份 |
| Runtime | INTEGER | | 时长（分钟） |
| Director | TEXT | | 导演 |
| Studio | TEXT | | 片商 |
| PosterFileLocation | TEXT | | 海报路径 |
| FanArtLocation | TEXT | | 封面图/背景图路径 |
| MovieLocation | TEXT | | 影片文件路径（多个用 `\|` 分隔） |
| DateAdded | TEXT | | 入库日期 (yyyy-MM-dd) |
| ReleaseDate | TEXT | | 发行日期 |
| PlayedCount | INTEGER | DEFAULT 0 | 播放次数 |
| LastPlayedAt | TEXT | | 上次播放时间 (ISO 8601) |
| Progress | REAL | DEFAULT 0 | 上次播放进度百分比（续播用） |
| Rating | REAL | DEFAULT 0 | 评分（从演员 Overall 聚合） |
| Favorite | INTEGER | DEFAULT 0 | 是否喜欢 (0/1) |
| HasNfo | INTEGER | DEFAULT 0 | 是否有 NFO 元数据；前端「骑兵/步兵」分类依据（withNfo = 骑兵，noNfo = 步兵） |

### 3.2 Actor（演员）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| Id | INTEGER | PK, AUTOINCREMENT | 主键 |
| Name | TEXT | UNIQUE | 演员名 |
| DateofBirth | TEXT | | 生日 (yyyy-MM-dd) |
| Height | TEXT | | 身高，如 "165cm" |
| Cup | TEXT | | 罩杯，如 "D Cup" |
| Bust | TEXT | | 胸围 |
| Waist | TEXT | | 腰围 |
| Hips | TEXT | | 臀围 |
| Looks | TEXT | | 颜值评分 (1-10) |
| Body | TEXT | | 身材评分 (1-10) |
| SexAppeal | TEXT | | 性感度评分 (1-10) |
| Overall | TEXT | | 综合评分 (1-10) |
| LastUpdated | TEXT | | 最后更新日期 |
| Favorite | INTEGER | DEFAULT 0 | 是否喜欢 (0/1) |

### 3.3 Genre / Tag / Director / Studio

| 模型 | 字段 | 类型 | 约束 |
|---|---|---|---|
| Genre | Id, Name | INTEGER PK, TEXT UNIQUE | — |
| Tag | Id, Name | INTEGER PK, TEXT UNIQUE | — |
| Director | (隐式，Movie.Director 字段) | — | — |
| Studio | (隐式，Movie.Studio 字段) | — | — |

### 3.4 PlaybackHistory（播放历史）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| Id | INTEGER | PK, AUTOINCREMENT | 主键 |
| MovieId | TEXT | FK → Movie(ImdbId), NOT NULL | 关联影片 |
| StartedAt | TEXT | NOT NULL | 开始播放时间 (ISO 8601) |
| EndedAt | TEXT | | 结束/暂停时间 |
| Duration | INTEGER | | 本次观看秒数 |
| Percentage | REAL | | 看完比例 (0-100) |
| CreatedAt | TEXT | NOT NULL | 记录创建时间 |

索引: `idx_history_movie` ON PlaybackHistory(MovieId); `idx_history_started` ON PlaybackHistory(StartedAt)

### 3.5 WatchedMovie（观影片单快照）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| ImdbId | TEXT | PK | 番号 |
| Title | TEXT | | 观看时的标题快照 |
| Actors | TEXT | | 演员名快照（", " 分隔） |
| PlayCount | INTEGER | | 累计播放次数 |
| TotalDurationSec | INTEGER | | 累计观看秒数 |
| FirstWatchedAt | TEXT | | 首次观看时间 |
| LastWatchedAt | TEXT | | 最近观看时间 |

- 与 Movie 无外键：影片删库后记录仍保留（只增不减的观看档案）。
- 播放开始（POST `/api/history`）upsert 并 `PlayCount + 1`；进度上报（PATCH `/api/history/{id}`）按时长差值累加 `TotalDurationSec`。
- 启动时从现有 PlaybackHistory 幂等回填（`INSERT OR IGNORE`）。
- 查询时实时 join Movie/Actor 计算 `InLibrary` 状态。

### 3.6 关联表与其它

| 表 | 字段 | 说明 |
|---|---|---|
| MovieActors | Id(PK), ImdbId(FK→Movie), ActorId(FK→Actor) | 影片-演员多对多 |
| MovieGenres | Id(PK), ImdbId(FK→Movie), GenreId(FK→Genre) | 影片-类型多对多 |
| MovieTags | Id(PK), ImdbId(FK→Movie), TagId(FK→Tag) | 影片-标签多对多 |
| PlayList | Id(PK), Name, CreatedAt | 播放列表（模型保留，当前无 API 使用） |
| PlayListItem | Id(PK), PlayListId(FK), ImdbId, SortOrder | 播放列表项（同上） |
| UserSettings | Id(PK), Key(UNIQUE), Value | 键值设置 |
| AccessToken | Id(PK), TokenHash, CreatedAt, ExpiresAt, LastActiveAt, UserAgent | Remote Access 令牌 |

### 3.7 ER 关系

```
Movie ──┬── MovieActors ──── Actor
        ├── MovieGenres ──── Genre
        ├── MovieTags ────── Tag
        └── PlaybackHistory (1:N)

PlayList ─── PlayListItem (1:N) ─── Movie
WatchedMovie（独立快照表，无外键）
UserSettings / AccessToken（独立）
```

---

## 四、API 接口设计

Base URL: `http://localhost:5000/api`（Remote Access 开启后 `https://0.0.0.0:5000/api`）

### 4.1 影片 `/api/movies`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/movies` | 所有影片，支持 `?sortBy=&sortOrder=` |
| GET | `/api/movies/{imdbId}` | 影片详情（含 Actor/Genre/Tag） |
| GET | `/api/movies/recent` | 最近添加（`?days=30&limit=50`） |
| GET | `/api/movies/years` | 所有年份列表 |
| GET | `/api/movies/favorites` | 喜欢影片 |
| POST | `/api/movies/filter` | **统一筛选接口**（核心，分页） |
| POST | `/api/movies/search` | 模糊搜索（番号/标题，大小写不敏感，单字可搜） |
| POST | `/api/movies/scan` | 触发 NFO 扫描入库 |
| POST | `/api/movies/favorite/{imdbId}` | 切换喜欢，返回新状态 |
| POST | `/api/movies/{imdbId}/open-folder` | 资源管理器打开影片所在目录并选中文件 |

#### 统一筛选 `POST /api/movies/filter`

```json
{
  "searchTerm": "",
  "actors": [], "genres": [], "tags": [], "directors": [], "studios": [],
  "yearFrom": 2018, "yearTo": 2024,
  "heightFrom": 140, "heightTo": 190,
  "cups": ["C", "D"],
  "ageFrom": 18, "ageTo": 50,
  "ratingFrom": 3.0,
  "playedMin": 0, "playedMax": null,
  "favoriteOnly": false,
  "nfoMode": "all",          // all | withNfo（骑兵） | noNfo（步兵）
  "isAndOperator": false,    // false = 多选任一（OR）；true = 同时具备（AND）
  "sortBy": "dateAdded",     // dateAdded | title | year | rating | playcount
  "sortOrder": "desc",
  "page": 1, "pageSize": 30
}
```

- `searchTerm` 在 ImdbId/Title 上做小写折叠包含匹配。
- 响应：`{ totalCount, page, pageSize, items: MovieViewModel[] }`。
- 扫描 `POST /api/movies/scan` 请求体：`{ directory, dateRange, scrapeActorInfo, forceUpdate }`；`ScanNoMetadataMovies` 设置决定是否扫描无 NFO 影片（默认 true）。

### 4.2 视频流 `/api/stream`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/stream/{imdbId}` | 视频流，支持 Range（206 Partial Content） |
| GET | `/api/stream/{imdbId}/info` | 视频元信息（filePath/size/duration/resolution/codec） |
| GET | `/api/stream/{imdbId}/subtitle` | 字幕（.vtt/.srt/.ass → 统一转 WebVTT 输出） |
| GET | `/api/stream/{imdbId}/preview.vtt` | 缩略图预览 VTT 坐标文件（缺失时懒触发后台生成） |
| GET | `/api/stream/{imdbId}/preview.jpg` | 缩略图雪碧图 |
| GET | `/api/stream/{imdbId}/preview-info` | 预览元数据（number/column/width/height） |
| GET | `/api/stream/{imdbId}/preview-status` | 预览生成进度（status/progress/error） |

### 4.3 图片 `/api/image`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/image/poster/{imdbId}` | 海报；无 NFO 且无封面时懒生成视频首帧作为封面 |
| GET | `/api/image/fanart/{imdbId}` | 封面/背景图 |
| GET | `/api/image/actor/{name}` | 演员头像（从 `ActorPhotoDirectory` 查找 `{name}.jpg`/`.png`） |

### 4.4 演员 `/api/actors`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/actors` | 所有演员，支持 `?search=` |
| GET | `/api/actors/{name}` | 演员详情 |
| GET | `/api/actors/{name}/stats` | 演员统计 |
| GET | `/api/actors/favorites` | 喜欢演员 |
| GET | `/api/actors/local` | 本地有影片的演员 |
| POST | `/api/actors/filter` | 演员筛选（身高/罩杯/年龄范围） |
| POST | `/api/actors/favorite/{name}` | 切换喜欢 |
| POST | `/api/actors/scrape` | 触发演员信息爬取（minnano-av.com） |
| POST | `/api/actors/sync-avatars` | 同步 gfriends 演员头像（同步阻塞，返回统计） |

### 4.5 统计 `/api/stats`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/stats/dashboard` | 仪表盘聚合数据（总数/播放/排行/30天趋势/一年热力图/日播放） |
| GET | `/api/stats/watchlist` | 观影片单，`?filter=all\|inLibrary\|deleted` |

### 4.6 播放历史 `/api/history`

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/history` | 创建播放记录；同步增加 Movie.PlayedCount/Progress/LastPlayedAt，并 upsert WatchedMovies 快照 |
| PATCH | `/api/history/{id}` | 更新观看时长/百分比；累加 WatchedMovies.TotalDurationSec 差值 |
| GET | `/api/history/movie/{imdbId}` | 某影片的最近 50 条历史 |

### 4.7 设置与认证

| 路径 | 说明 |
|---|---|
| `GET /api/settings` / `GET /api/settings/{key}` / `PUT /api/settings` | 读取/保存 KV 设置 |
| `PUT /api/settings/password` | 直接设置/修改访问密码（注销所有会话） |
| `GET /api/settings/remote-access` | Remote Access 开关状态 + 本机 IP |
| `GET /api/settings/network-info` | 本机 IP、端口、端口转发检测 |
| `GET /api/settings/sessions` / `DELETE /api/settings/sessions/{id}` / `DELETE /api/settings/sessions` | 会话列表 / 注销单个 / 注销全部 |
| `POST /api/auth/set-password` | 首次设置密码（已设置则拒绝） |
| `POST /api/auth/login` | 登录，签发 30 天 Token |
| `POST /api/auth/change-password` | 验证旧密码后修改，注销所有会话 |
| `GET /api/auth/status` | `{ hasPassword, activeSessions }` |
| `POST /api/auth/revoke-all` | 注销所有会话 |

### 4.8 元数据与刮削

| 路径 | 说明 |
|---|---|
| `GET /api/genres` / `GET /api/tags` / `GET /api/directors` / `GET /api/studios` | 元数据列表 |
| `POST /api/scraper/javsp/run` | 启动 JavSP 整库刮削（需 `JavSP:Enabled=true`；已有任务运行返回 409；成功后返回 202） |
| `GET /api/scraper/javsp/progress` | JavSP 进度：`status: idle\|running\|done\|failed` + total/ok/skipped/failed/error |

### 4.9 Remote Access 安全模型

```
请求 → RemoteAccess.Enabled?
  ├── false → 和现在一样（localhost:5000，无认证，无HTTPS）
  └── true → HTTPS:5000 + HTTP:5001(媒体) + 认证
       └── 本机IP? → 免认证（管理员）
            └── 否 → Token 验证（手机端）
                 ├── 有效+未过期 → 放行，滑动续期
                 └── 无效 → 401 → POST /api/auth/login
                      └── 5次失败/15分钟/IP → 429
```

- Token: `SHA256(Guid.NewGuid())`，30 天过期，<7 天自动续期；密码以 `salt:SHA256(password+salt)` 存 `UserSettings.AccessPassword`。
- 前端存 `localStorage`，注入 `X-Auth-Token` header + `?token=` query（媒体资源）。
- 当前仓库 `appsettings.json` 配置：`RemoteAccess.Enabled = true`，`BindAddress = 0.0.0.0`，`Port = 5000`，`UseHttps = true`，自签证书 `Certs/cert.pfx`。

---

## 五、JavSP 刮削集成

- **形态**：仓库内 vendoring + 独立子进程桥接（方案 A）。不 in-process import JavSP（其会覆盖 `print`、解析 `sys.argv`、导入时固化配置）。
- **流程**：
  1. 设置页开启 `JavSP:Enabled` 并配置 `JavSP:ProxyPort` / `JavSP:ScanDirectory`（留空复用 `MovieDirectory`；多目录以 `|` 分隔时仅取首个）/ `JavSP:PythonPath`（留空用内置 `.venv/Scripts/python.exe`）/ `JavSP:CrawlerSelection`。
  2. `POST /api/scraper/javsp/run` → `JavScraperService` 后台 `Task.Run` 启动 `bridge.py --dir <scanDir> [--proxy <port>] [--crawlers <list>]`，工作目录 `Scraper/JavSP`。
  3. 代理通过环境变量 `JAVSP_NETWORK_PROXY_SERVER` 注入（端口自动补 `http://127.0.0.1:<port>`）；`bridge.py` 在导入 JavSP 模块前设置代理环境变量，并临时替换 `sys.argv` 防止 JavSP 误读 .NET 命令行，导入后为 argparse 恢复真实 argv。
  4. bridge 关闭 `move_files`，并发抓取，下载封面/背景图到影片目录，写本项目兼容 NFO（补 `<year>`、`<release>`），输出 `***BRIDGE_RESULT***{json}` 汇总。
  5. 退出码 0 后解析汇总，复用现有 `FileScannerService.ScanFiles` + `MovieService.InsertMoviesAsync`（`ForceUpdate=true`）+ `DeleteNonExistentMoviesAsync` 入库。
  6. 进度存于静态字典，前端 `useJavSpProgress` 在 `running` 时每 1.5s 轮询。
- **单任务锁**：`JavScraperService` 静态 `_running`，同一时间只允许一个刮削任务。
- **打包**：`build.ps1` 将整个 `jav-manager-api/Scraper`（含 vendored JavSP 与 `.venv`）复制到 `publish/api/Scraper`（复制前先删除目标，避免 `Copy-Item` 嵌套目录）。

### 设置项（UserSettings KV）

| Key | 默认/说明 |
|---|---|
| `MovieDirectory` | 影片根目录（支持 `\|` 分隔多目录） |
| `ActorPhotoDirectory` | 演员照片目录 |
| `ScanDateRange` | 扫描时间范围（-1 全部） |
| `ScanScrapeActorInfo` | 扫描时爬取演员信息 |
| `ScanForceUpdate` | 强制更新 |
| `ScanNoMetadataMovies` | 是否扫描无 NFO / FC2 影片（默认 true） |
| `PreviewGenerationEnabled` | 是否生成进度条预览缩略图（默认 true） |
| `JavSP:Enabled` / `JavSP:ProxyPort` / `JavSP:ScanDirectory` / `JavSP:PythonPath` / `JavSP:CrawlerSelection` | JavSP 刮削配置 |
| `ActorAvatarRepoBaseUrl` / `ActorAvatarUseAIFix` | 头像同步源（默认 jsDelivr）/ 优先 AI-Fix 图（默认 true） |
| `AccessPassword` | Remote Access 密码哈希（`salt:hash`） |

### 无 NFO / FC2 影片处理

- 扫描规则：三套正则 `StrictImdbRegex ^[A-Z]{4}-\d{3,}$`、`ImdbIdRegex [A-Z]{3,5}-\d{2,5}`、`Fc2Regex FC2-PPV-\d{4,}|FC2-\d{4,}`。
- 无 NFO 但能提取番号的影片由 `ProcessOrphanVideos` 入库，`HasNfo = false`，`Title` 取文件名中的中文/日文描述（剔除番号与编码标签），否则回退为番号。
- 无 NFO 且无封面的影片在请求海报时懒生成视频首帧作为封面（`PreviewThumbnailService.GetOrCreateFirstFrameAsync`）。
- 前端导航栏 `NfoModeToggle` 切换 `nfoMode`：全部 / 骑兵（有 NFO）/ 步兵（无 NFO）。

### 演员头像同步

- `POST /api/actors/sync-avatars` 同步阻塞执行：拉取 `Filetree.json`（gzip/重试）→ 构建别名索引 → 按演员名（去括号、NFKC、异体字映射、小写归一）匹配 → 下载保存为 `{Actor.Name}.jpg`（优先 `AI-Fix-` 文件）→ 删除照片目录中不再属于当前演员集合的 `.jpg`/`.png` → 返回统计（totalActors/downloaded/unchanged/notMatched/deleted/errors/notMatchedList）。

---

## 六、前端路由

| 路径 | 组件 | 说明 |
|---|---|---|
| `/` | MovieGrid | 媒体库主页（虚拟滚动 + 无限加载 + 滚动位置恢复 + 响应式列数） |
| `/movie/:imdbId` | MovieDetail | 影片详情（snap-scroll 双区域） |
| `/play/:imdbId` | VideoPlayer | 全屏播放器（桌面 ArtPlayer；iOS/iPadOS 用原生 `<video>`；同女优推荐） |
| `/actors` | ActorGrid | 演员浏览（头像 + 筛选 + 点击跳转） |
| `/actor/:name` | ActorDetail | 演员详情 |
| `/dashboard` | Dashboard | 统计仪表盘（StatCards + TopChart + TrendChart + Heatmap + 观影片单入口卡） |
| `/dashboard/watchlist` | WatchlistPage | 观影片单二级表格页（可排序、筛选全部/在库/已删除、导出 `.xlsx`） |
| `/settings` | SettingsViewer | 设置（影片库/扫描/头像同步/JavSP 刮削/远程访问/会话管理） |
| `/login` | LoginPage | 登录页（Remote Access 时） |

---

## 七、关键约定

- **Movie PK**: `ImdbId` (string, e.g. "ABCD-123")，非数值。
- **API_BASE**: 从 `@/lib/constants` 导入（值为 `/api`），不硬编码。
- **图片/视频 URL**: 使用 `getMediaUrl()` 注入 `?token=` query 并处理 Android HTTP 媒体通道。
- **API 请求**: 统一使用 `fetchJson`，不直接 `fetch`。
- **状态管理**: UI 状态 → Zustand stores（filterStore/themeStore/playerStore/shuffleStore），服务端数据 → TanStack Query，不混用。
- **数据库**: 当前实际为 `EnsureCreated()` + `Program.cs` 幂等 SQL 补列/建表/回填；Migrations 仅 InitialCreate。新增 schema 变更沿用此模式或补正式 migration。
- **端口**: API 默认 5000，Vite dev 5173（代理 `/api`、`/images` → 5000），生产模式 API 托管 `jav-manager-api/wwwroot`。
- **Remote Access**: 由 `appsettings.json` 的 `RemoteAccess:Enabled` 控制（当前仓库配置为 `true`）。开启后 Kestrel 双端口（HTTPS:5000 页面 + HTTP:5001 媒体），Android Chrome 自签证书兼容。
- **ImdbId 正则**: `[A-Z]{4}-\d{3,}`（另有宽松正则与 FC2 正则）。
- **Path alias**: `@/` → `src/`。
- **表单验证**: React Hook Form 统一用 `Controller`（避免 React 19 下 `watch()` 问题）。
- **播放器**: 桌面端 ArtPlayer；iOS/iPadOS 使用 `NativeVideoPlayer`（原生 `<video>`，系统控件/AirPlay/PiP/HEVC）；触屏设备跳过预览缩略图 toast 生成流程。
- **滚动位置**: 前进/新导航回顶（`ScrollToTop`），后退（POP）精确恢复到原影片行（`scrollRestore` + `MovieGrid` initialTopMostItemIndex）。
- **JavSP**: 只能子进程调用；代理必须在导入 JavSP 模块前注入。
- **无测试**: MVP 阶段，无测试基础设施。
