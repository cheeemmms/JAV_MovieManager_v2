# 项目架构

> 项目路径：`D:\Personal_file\VibeCoding\Program\JAV_MovieManager_v2`

---

## 一、总体架构

```
┌─────────────────────────────────────────────────────┐
│                  jav-manager-tray                     │
│                 (WPF 系统托盘壳)                        │
│  启动 → 隐藏窗口 → 运行后端API → 打开浏览器              │
└──────────────────┬──────────────────────────────────┘
                   │ 启动/管理
┌──────────────────▼──────────────────────────────────┐
│                 jav-manager-api                       │
│              (.NET 9 Web API + EF Core 9)             │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │Controllers│  │  Services    │  │   Data Layer  │  │
│  │ Movies   │  │ MovieService │  │ AppDbContext  │  │
│  │ Stream   │  │ StreamService│  │   + Migrations│  │
│  │ Actors   │  │ ScanService  │  │   SQLite DB   │  │
│  │ Stats    │  │ StatsService │  │               │  │
│  │ Settings │  │ ScrapeService│  │               │  │
│  │ Images   │  │PreviewThumb  │  │               │  │
│  │ Auth     │  │              │  │               │  │
│  └──────────┘  └──────────────┘  └───────────────┘  │
└──────────────────┬──────────────────────────────────┘
                   │ HTTP REST API
┌──────────────────▼──────────────────────────────────┐
│                  jav-manager-web                      │
│           (React 19 + Vite + TypeScript)              │
│  ┌────────────────────────────────────────────────┐  │
│  │              Zustand Stores                     │  │
│  │   filterStore / themeStore / playerStore        │  │
│  ├────────────────────────────────────────────────┤  │
│  │          TanStack Query (API Layer)             │  │
│  ├────────────────────────────────────────────────┤  │
│  │            React Router (6 routes)              │  │
│  ├──────────┬──────────┬──────────┬──────────────┤  │
│  │ MovieGrid│  Player  │Dashboard │  Settings     │  │
│  │ FilterPanel│ArtPlayer│ Recharts │  RHF + Zod   │  │
│  │ Virtuoso │ Framer M.│ StatCards│              │  │
│  └──────────┴──────────┴──────────┴──────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## 二、项目目录结构

```
JAV_MovieManager_v2/
├── jav-manager-api/                    # .NET 9 后端
│   ├── Controllers/
│   │   ├── MoviesController.cs         # 影片 CRUD + 筛选
│   │   ├── StreamController.cs         # 视频流（Range）+ 缩略图预览
│   │   ├── ActorsController.cs         # 演员
│   │   ├── GenresController.cs         # 类型
│   │   ├── TagsController.cs           # 标签
│   │   ├── DirectorsController.cs      # 导演
│   │   ├── StudiosController.cs        # 片商
│   │   ├── StatsController.cs          # 统计数据
│   │   ├── HistoryController.cs        # 播放历史
│   │   ├── SettingsController.cs       # 用户设置 + 远程访问管理
│   │   ├── ImageController.cs          # 封面/海报/演员头像
│   │   └── AuthController.cs           # Token 认证（Remote Access）
│   ├── Services/
│   │   ├── MovieService.cs             # 影片业务逻辑
│   │   ├── FileScannerService.cs       # NFO 扫描（跳过 .preview 目录）
│   │   ├── PreviewThumbnailService.cs  # FFmpeg 雪碧图 + VTT 生成
│   │   ├── StreamService.cs            # 视频流 + 字幕查找 + 预览图
│   │   ├── ActorService.cs             # 演员业务
│   │   ├── ScrapeService.cs            # 演员信息爬取（minnano-av.com）
│   │   ├── StatsService.cs             # 统计计算
│   │   └── NetworkHelper.cs            # 局域网IP检测 + 端口转发检测
│   ├── Middleware/
│   │   ├── TokenAuthMiddleware.cs      # Token 验证（header + query 双通道）
│   │   └── RateLimitMiddleware.cs      # 登录速率限制（5次/15分钟/IP）
│   ├── Models/
│   │   ├── Movie.cs / Actor.cs / Genre.cs / Tag.cs
│   │   ├── Director.cs / Studio.cs
│   │   ├── PlaybackHistory.cs / PlayList.cs / PlayListItem.cs
│   │   ├── AccessToken.cs / UserSettings.cs
│   │   └── DTOs/ (MovieViewModel, ActorViewModel, FilterRequest, StatsResponse...)
│   ├── Data/
│   │   ├── AppDbContext.cs
│   │   └── Migrations/
│   ├── appsettings.json
│   └── Program.cs
│
├── jav-manager-web/                    # React 前端
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                     # shadcn/ui 组件
│   │   │   ├── layout/ (AppLayout, Navbar, ActiveFiltersBar)
│   │   │   ├── movies/ (MovieGrid, MovieCard, MovieDetail)
│   │   │   ├── player/ (ArtPlayerWrapper, VideoPlayer)
│   │   │   ├── filter/ (FilterPanel, ActorSearch, SavedFilters)
│   │   │   ├── dashboard/ (StatCards, TopChart, TrendChart, Heatmap)
│   │   │   ├── settings/ (SettingsViewer)
│   │   │   └── auth/ (LoginPage)
│   │   ├── hooks/ (useDebounce, useMediaQuery, usePlaybackRecording)
│   │   ├── services/ (api, movieService, actorService, statsService, settingsService, authService)
│   │   ├── stores/ (filterStore, themeStore, playerStore)
│   │   ├── lib/ (utils, constants)
│   │   ├── types/ (movie, actor, filter, stats)
│   │   ├── App.tsx / main.tsx / index.css
│   │   └── router.tsx
│   ├── vite.config.ts
│   └── package.json
│
└── jav-manager-tray/                   # WPF 托盘壳
    ├── MainWindow.xaml.cs              # 隐藏窗口 + 启动API + 打开浏览器
    ├── App.xaml / App.xaml.cs
    └── jav-manager-tray.csproj
```

---

## 三、数据库 Schema

### 3.1 Movie（影片）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| ImdbId | TEXT | PK | 番号，如 ABCD-123 |
| Title | TEXT | | 影片标题 |
| Plot | TEXT | | 简介 |
| Year | INTEGER | | 发行年份 |
| Runtime | INTEGER | | 时长（分钟） |
| Director | TEXT | | 导演 |
| Studio | TEXT | | 片商 |
| PosterFileLocation | TEXT | | 海报路径 |
| FanArtLocation | TEXT | | 封面图/背景图路径 |
| MovieLocation | TEXT | | 影片文件路径（多个用\|分隔） |
| DateAdded | TEXT | | 入库日期 (yyyy-MM-dd) |
| ReleaseDate | TEXT | | 发行日期 |
| PlayedCount | INTEGER | DEFAULT 0 | 播放次数 |
| LastPlayedAt | TEXT | | 上次播放时间 (ISO 8601) |
| Progress | REAL | DEFAULT 0 | 上次播放进度百分比（续播用） |
| Rating | REAL | DEFAULT 0 | 评分（从演员Overall聚合） |
| Favorite | INTEGER | DEFAULT 0 | 是否喜欢 (0/1) |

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

### 3.5 关联表

| 表 | 字段 | 说明 |
|---|---|---|
| MovieActors | Id(PK), ImdbId(FK→Movie), ActorName(FK→Actor) | 影片-演员多对多 |
| MovieGenres | Id(PK), ImdbId(FK→Movie), GenreName(FK→Genre) | 影片-类型多对多 |
| MovieTags | Id(PK), ImdbId(FK→Movie), TagName(FK→Tag) | 影片-标签多对多 |
| PlayList | Id(PK), Name, CreatedAt | 播放列表 |
| PlayListItem | Id(PK), PlayListId(FK), ImdbId, SortOrder | 播放列表项 |
| UserSettings | Id(PK), Key(UNIQUE), Value | 键值设置 |
| AccessToken | Id(PK), TokenHash, CreatedAt, ExpiresAt, LastActiveAt, UserAgent | Remote Access 令牌 |

### 3.6 ER 关系

```
Movie ──┬── MovieActors ──── Actor
        ├── MovieGenres ──── Genre
        ├── MovieTags ────── Tag
        └── PlaybackHistory (1:N)

PlayList ─── PlayListItem (1:N) ─── Movie
UserSettings / AccessToken (独立)
```

---

## 四、API 接口设计

Base URL: `http://localhost:5000/api`（Remote Access 开启后 `https://0.0.0.0:5000/api`）

### 4.1 影片 `/api/movies`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/movies` | 所有影片，支持 `?sort=&page=&pageSize=` |
| GET | `/api/movies/{imdbId}` | 影片详情（含 Actor/Genre/Tag） |
| GET | `/api/movies/recent` | 最近添加（默认30天） |
| GET | `/api/movies/years` | 所有年份列表 |
| GET | `/api/movies/favorites` | 喜欢影片 |
| POST | `/api/movies/filter` | **统一筛选接口**（核心） |
| POST | `/api/movies/search` | 模糊搜索（番号/标题） |
| POST | `/api/movies/scan` | 触发 NFO 扫描入库 |
| POST | `/api/movies/favorite/{imdbId}` | 切换喜欢，返回新状态 |

#### 统一筛选 `POST /api/movies/filter`

```json
{
  "searchTerm": "", "actors": [], "genres": [], "tags": [],
  "directors": [], "studios": [], "cups": [],
  "yearFrom": 2018, "yearTo": 2024,
  "heightFrom": 140, "heightTo": 190,
  "ageFrom": 18, "ageTo": 50,
  "ratingFrom": 3.0,
  "playedMin": 0, "playedMax": null,
  "favoriteOnly": false, "isAndOperator": true,
  "sortBy": "dateAdded", "sortOrder": "desc",
  "page": 1, "pageSize": 50
}
```

### 4.2 视频流 `/api/stream`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/stream/{imdbId}` | 视频流，支持 Range（206 Partial Content） |
| GET | `/api/stream/{imdbId}/info` | 视频元信息（filePath/size/duration/resolution/codec） |
| GET | `/api/stream/{imdbId}/subtitle` | 字幕文件（查找 .srt/.ass/.vtt，Ude 自动检测编码） |
| GET | `/api/stream/{imdbId}/preview.vtt` | 缩略图预览 VTT 坐标文件 |
| GET | `/api/stream/{imdbId}/preview.jpg` | 缩略图雪碧图 |
| GET | `/api/stream/{imdbId}/preview-info` | 预览元数据（number/column/width/height） |

### 4.3 图片 `/api/image`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/image/poster/{imdbId}` | 海报 |
| GET | `/api/image/fanart/{imdbId}` | 封面/背景图 |
| GET | `/api/image/actor/{name}` | 演员头像（从 ActorPhotoDirectory 查找） |
| GET | `/api/image/placeholder/poster` | 默认占位图 |

### 4.4 演员 `/api/actors`

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/actors` | 所有演员，支持 `?search=` |
| GET | `/api/actors/{name}` | 演员详情 |
| GET | `/api/actors/favorites` | 喜欢演员 |
| GET | `/api/actors/local` | 本地有影片的演员 |
| POST | `/api/actors/filter` | 演员筛选（身高/罩杯/年龄） |
| POST | `/api/actors/favorite/{name}` | 切换喜欢 |
| POST | `/api/actors/scrape` | 触发爬取演员信息 |

### 4.5 其他端点

| 路径 | 说明 |
|---|---|
| `GET /api/genres` / `GET /api/tags` / `GET /api/directors` / `GET /api/studios` | 元数据列表 |
| `GET /api/stats/dashboard` / `top-actors` / `top-tags` / `top-studios` / `trend?days=` / `heatmap?year=` / `{imdbId}` | 统计数据 |
| `GET/POST /api/history` / `PATCH /api/history/{id}` | 播放历史 |
| `GET/PUT /api/settings` | 用户设置 |
| `PUT /api/settings/password` / `GET /api/settings/remote-access` / `GET /api/settings/network-info` / `GET|DELETE /api/settings/sessions[/{id}]` | Remote Access 管理 |
| `POST /api/auth/login` / `change-password` / `GET /api/auth/status` / `POST /api/auth/revoke-all` | 认证 |

### 4.6 Remote Access 安全模型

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

Token: `SHA256(Guid.NewGuid())`，30天过期，<7天自动续期。前端存 `localStorage`，注入 `X-Auth-Token` header + `?token=` query（媒体资源）。

---

## 五、前端路由

| 路径 | 组件 | 说明 |
|---|---|---|
| `/` | MovieGrid | 媒体库主页（虚拟滚动 + 6列响应式） |
| `/movie/:imdbId` | MovieDetail | 影片详情（snap-scroll 双区域） |
| `/play/:imdbId` | VideoPlayer | 全屏播放器（ArtPlayer + 同女优推荐） |
| `/actors` | ActorGrid | 演员浏览（头像 + 筛选 + 点击跳转） |
| `/dashboard` | Dashboard | 统计仪表盘（卡片 + 图表 + GitHub热力图） |
| `/settings` | SettingsViewer | 设置（目录/扫描/远程访问/会话管理） |
| `/login` | LoginPage | 登录页（Remote Access 时） |

---

## 六、关键约定

- **Movie PK**: `ImdbId` (string, e.g. "ABCD-123")，非数值
- **API_BASE**: 从 `@/lib/constants` 导入，不硬编码
- **数据库**: EF Core migrations 管理 schema 变更，`EnsureCreated()` 仅用于初始建库
- **状态管理**: UI 状态 → Zustand stores，服务端数据 → TanStack Query，不混用
- **端口**: API 默认 5000，Vite dev 5173（proxy → 5000），生产模式 API 直接托管 wwwroot
- **Remote Access**: 默认关闭。开启后 Kestrel 双端口（HTTPS:5000 页面 + HTTP:5001 媒体），Android Chrome 自签证书兼容
- **ImdbId 正则**: `[A-Z]{4}-\d{3,}`
- **Path alias**: `@/` → `src/`
- **无测试**: MVP 阶段，无测试基础设施
