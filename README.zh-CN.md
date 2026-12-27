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
  <strong>一款内嵌网页播放器与工具箱的现代化 JAV 影片管理器。</strong><br />
  全面重写 — .NET 9 + React 19 + Tailwind CSS 4 + ArtPlayer。
</p>

---

> **本项目是对** [JAV_MovieManager](https://github.com/4evergaeul/JAV_MovieManager)（作者 [@4evergaeul](https://github.com/4evergaeul)）**的全面重写**。原项目基于 .NET 5 + React 17 + Ant Design 4 构建，依赖 PotPlayer 进行外部播放。v2 将整个技术栈重写为 .NET 9 + React 19 + TypeScript 6 + Tailwind CSS 4 + shadcn/ui，用内嵌 ArtPlayer（iOS/iPadOS 使用原生 `<video>`）替代了 PotPlayer，实现浏览器内视频播放。

---

## ⚠️ 免责声明

本软件用于管理和浏览存储在本地文件系统上的**合法获取的**成人影片合集。使用本软件即表示您知晓：

- 本应用管理的所有媒体文件均存储在**您自己的本地电脑**上。
- 您需自行确保所管理的内容符合所在司法管辖区的所有适用法律。
- 本项目**不提供、不分发、不链接任何受版权保护的内容或成人内容**。
- 开发者对任何滥用本软件的行为概不负责。

---

## 🤖 AI 创作声明

本项目在**AI 编程助手**的辅助下完成开发，涵盖架构设计、代码生成、调试及部署脚本等全生命周期。所有 AI 生成的代码均经人工开发者审查、测试并确认后方才提交至仓库。

---

## ✨ 功能特性

### 📀 媒体库
- **NFO 扫描** — 从 `.nfo` 元数据文件及同目录 poster/fanart 图片导入影片（兼容 `<num>`/`<uniqueid>`/`<id>`/`<premiered>` 及容错年份/时长解析）
- **无 NFO / FC2 / 本地视频支持** — 兼容大小写、下划线、数字前缀番号及无番号国产/本地视频，支持 `.mp4/.mkv/.avi/.wmv/.mov/.m4v/.ts/.webm/.flv/.mpg/.mpeg/.rmvb`；文件名描述作为标题、首帧懒截封面；顶栏可切换 骑兵（有 NFO）/ 步兵（无 NFO）库别
- **一键自动检修与自愈** — 顶栏/设置页/播放器内提供「自动检修」按钮，自动排查并修复视频路径失效（文件移动、重命名、移动硬盘盘符变化）、新加视频未入库、目录多余引号、封面路径失配、续播进度不同步与孤儿元数据，并在扫描异常/硬盘未挂载时自动保护片库不被误删
- **虚拟滚动网格** — 流畅浏览大量影片（react-virtuoso）
- **Blurhash 占位图** — 海报加载前的模糊占位效果
- **响应式列数** — 2–6 列自适应窗口宽度
- **悬停预览** — 动画覆盖层，含播放按钮和元数据
- **全局搜索** — 命令面板搜索（`/`），支持番号或标题
- **收藏与快捷操作** — 在详情页/播放器中切换收藏、展示评分、在资源管理器中定位文件

### 🔍 高级筛选
- **多维筛选** — 类型、标签、导演、片商、罩杯；可从演员页按演员筛选
- **范围滑块** — 演员身高、演员年龄
- **排序** — 入库时间、年份、标题、评分、播放次数（升/降序）
- **AND/OR 模式** — 切换交集/并集匹配
- **保存筛选方案** — 保存和加载常用筛选组合
- **激活筛选条** — 一键移除单个筛选条件
- **右侧面板推入** — 筛选面板推挤内容而非覆盖

### 🎥 内嵌视频播放器
- **ArtPlayer 5.4（桌面端）** — 全功能 HTML5 播放器，H.265/HEVC 检测
- **原生 `<video>`（iOS/iPadOS）** — 系统播放器，支持 AirPlay、PiP 与 HEVC
- **缩略图预览** — 进度条悬浮显示 FFmpeg 生成的雪碧图 + WebVTT 缩略图（可配置开关）
- **键盘快捷键** — 空格（播放/暂停）、←→（快进快退）、F（全屏）、Esc（返回）
- **字幕支持** — 自动检测 `.srt` / `.ass` / `.vtt`，检测编码并统一转为 WebVTT
- **播放历史** — 记录观看时长、进度和完成百分比
- **续播提示** — 从上次退出的位置继续观看
- **视频路径自愈与缺文件提示** — 播放或打开文件夹遇到文件移动/盘符变动时自动重新定位并回写数据库；若磁盘文件确实失联，明确区分文件缺失与 HEVC 编码错误，并提供播放器内一键自动检修按钮

### 📊 统计与观看记录
- **概览卡片** — 影片总数、总播放次数/总时长、演员数、平均评分
- **排行榜** — 观看最多的演员/类型/片商（Recharts 柱状图）
- **30 天趋势** — 每日播放活动（折线图）
- **GitHub 风格热力图** — 全年播放活动可视化
- **WatchedMovies 片单快照** — 只增不减，影片删库后记录仍保留；独立观看记录页支持排序/筛选与 `.xlsx` 导出

### 👤 演员浏览
- **照片网格与详情页** — 使用本地照片浏览演员及详细资料
- **点击筛选** — 跳转到按该演员筛选的媒体库
- **身体数据** — 身高、罩杯、三围及来自爬虫的评分数据
- **头像同步** — 从 gfriends 头像库自动下载缺失头像并清理已不在库的演员照片
- **收藏统计** — 演员资料页展示该演员影片的收藏数量

### 🧰 工具箱
- **关注与更新（NewMovie）** — 管理关注老师（手动添加、从演员库选择、导入 NewMovie `config.yaml` / `javbus_stars.md`），通过 Playwright（优先系统 Chrome/Edge）扫描 JavBus 新作，按老师分组并可分批在浏览器打开
- **JavSP 刮削** — 内置 vendored JavSP 多站点刮削；扫描目录/落盘目录分离，普通/FC2/CID 抓取源可选，代理/超时/重试可配，实时进度/日志窗口/停止，结果表格
- **自动移动与入库** — 刮削完成后移入 `<落盘目录>/<女优或 #未知女优>/[<ImdbId>] <标题>/`（含 NFO/图片/同名字幕）并自动更新/插入数据库；poster 按 JavSP 默认 1.42 比例从 fanart 裁剪生成

### 📱 远程访问
- **HTTPS + HTTP 双端口** — HTTPS:5000 提供页面/API，HTTP:5001 提供媒体流（兼容 Android Chrome 自签证书）
- **Token 认证** — `X-Auth-Token` header + `?token=` query 双通道；30 天有效并自动续期
- **局域网** — 本机 IP 免认证；外网/手机通过 `/login` 登录
- **密码与会话管理** — 设置/修改访问密码，查看并注销活动会话

### 💾 数据备份
- **导出 / 导入（设置页）** — 单个 JSON 备份文件，包含：
  - 统计与观看数据：完整播放明细（`PlaybackHistories`）与观看片单快照（`WatchedMovies`）
  - 工具箱配置：关注老师名单 + 上次检查日期、JavSP 设置
  - 整体设置：影片目录/演员照片目录、扫描选项、预览缩略图开关
- **安全合并导入** — 保留现有数据；播放明细去重合并，影片不在库的历史明细跳过而片单快照仍导入（显示为已删除），关注老师按 JavBus UID 去重合并，设置项与 JavSP 配置覆盖
- **不包含** — 访问密码哈希、访问令牌/会话、旧 `JavSP:*` 遗留键以及 `appsettings.json` 的远程访问配置

### 🎨 用户体验
- **三种主题模式** — 浅色、深色、跟随系统
- **随机播放** — Fisher-Yates 洗牌算法遍历全部收藏
- **Toast 通知** — 非侵入式操作反馈
- **滚动位置恢复** — 浏览器后退回到之前浏览位置
- **全站中文化** — 移动端友好布局

### ⚙️ 后端
- **ASP.NET Core Web API（.NET 9）** — Controllers → Services → EF Core 9 → SQLite
- **SQLite 数据库** — 零配置、单文件数据库；启动时由 `EnsureCreated()` + 幂等 SQL 补丁（`DatabaseInitializer`）初始化/升级
- **HTTP Range 流传输** — 高效的视频流播放（支持拖拽进度条）
- **演员信息爬取** — 自动获取演员资料和身体数据
- **缩略图生成** — FFmpeg/FFprobe 雪碧图、WebVTT 与首帧封面
- **内部 Python 引擎** — 子进程 JSONL 协议（`Scraper/Engine/engine.py`）驱动 NewMovie 扫描与 JavSP 刮削，避免阻塞 .NET 进程
- **WPF 托盘壳** — `jav-manager-tray` 启动 API、健康检查后自动打开浏览器

---

## 🚀 快速开始（面向用户）

### 前置要求
- Windows 10/11（x64）
- 按 `.nfo` 元数据文件组织的影片目录（也支持无 NFO / FC2 文件）
- 网页浏览器（推荐 Chrome、Edge 或 Firefox）
- 可选：FFmpeg/FFprobe（位于 PATH 或常见安装位置，自动检测；用于进度条预览缩略图与无封面首帧截取）

### 安装

1. 从 [Releases](https://github.com/cheeemmms/JAV_MovieManager_v2/releases) 下载最新的 `publish.zip`
2. 解压到任意文件夹（如 `D:\JAV_MovieManager\`）
3. 双击 `jav-manager-tray.exe`
4. 程序将出现在系统托盘中，并自动打开默认浏览器

### 首次配置

1. 浏览器中打开 `http://localhost:5000`（启用远程访问时为 `https://localhost:5000`）
2. 点击导航栏中的 **设置**
3. 输入您的**影片目录路径**（即 `.nfo` 文件所在位置）
4. 点击 **开始扫描** 导入媒体库
5. 等待扫描完成 — 您的影片将出现在首页

### 端口配置

默认端口为 `5000`。如需更改，编辑 `api/appsettings.json`：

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

当 `RemoteAccess:Enabled` 为 `true` 时，API 在 `RemoteAccess:Port`（5000）绑定 HTTPS，并在 `Port + 1`（5001）绑定媒体 HTTP 端口。

---

## 🔄 软件更新（面向用户）

新版本发布时，请按以下步骤更新，同时保留数据库和设置：

1. **关闭应用** — 右键托盘图标 → Exit
2. **下载**新版 zip 文件（从 [Releases](https://github.com/cheeemmms/JAV_MovieManager_v2/releases) 页面）
3. **解压**到**单独临时文件夹**（如 `D:\temp\jav-manager-new\`）
4. 在当前安装目录**打开 PowerShell**（Shift+右键 → "在此处打开 PowerShell 窗口"）
5. 运行更新脚本：
   ```powershell
   powershell -ExecutionPolicy Bypass -File update.ps1 -NewVersionPath D:\temp\jav-manager-new
   ```
6. 提示时输入 `yes` 确认
7. 重启 `jav-manager-tray.exe`

脚本会自动保留 `api\Data\`（数据库）和 `api\Logs\`（日志）目录。更新前后也可在 **设置 → 数据备份** 中将观看记录、工具箱配置与整体设置导出为 JSON 备份。

### 重置数据库

如需从头开始（删除所有影片、历史记录和设置）：

```powershell
# 先关闭应用
Remove-Item publish\api\Data\jav-manager.db
# 重启 — 将自动创建空白数据库
```

---

## 🛠 开发环境搭建

### 前置要求
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- [Node.js 20+](https://nodejs.org/)
- [npm](https://www.npmjs.com/)（Node.js 自带）
- 工具箱可选：Python 3.10–3.12，本地 venv 位于 `Scraper/JavSP/.venv`（安装 JavSP 依赖以及 `playwright`、`beautifulsoup4`、`arrow`），NewMovie 扫描需系统安装 Chrome/Edge。该 venv 被 git 忽略，需在新环境自行安装。
- 可选：FFmpeg/FFprobe（用于预览缩略图）

### 克隆与安装

```bash
git clone https://github.com/cheeemmms/JAV_MovieManager_v2.git
cd JAV_MovieManager_v2

# 安装前端依赖
cd jav-manager-web
npm install

# 回到项目根目录
cd ..
```

### 开发模式

在两个终端中同时运行后端和前端：

```bash
# 终端 1：启动 API（数据库位于 jav-manager-api/Data）
cd jav-manager-api
dotnet run

# 终端 2：启动开发服务器（/api 与 /images 代理到 5000）
cd jav-manager-web
npm run dev
```

然后在浏览器打开 `http://localhost:5173`。

### 生产构建

```powershell
pwsh -ExecutionPolicy Bypass -File build.ps1
```

脚本会构建前端、发布 API 到 `publish/api`、复制 `Scraper/`（含 `Engine/` 与 `JavSP/.venv`）、发布托盘程序到 `publish/` 并复制 `update.ps1`。构建前会先停止运行中的 `jav-manager-api` / `jav-manager-tray` 以释放文件锁。

> **注意：** 重启托盘程序前必须执行 `build.ps1` 更新发布目录；仅执行 `dotnet build` / `npm run build` 只更新开发产物（`bin/` 与 `jav-manager-api/wwwroot`），托盘启动的 `publish/api` 不会变化。

输出在 `publish/` 目录：

```
publish/
├── jav-manager-tray.exe     # 桌面托盘程序
├── update.ps1               # 用户更新脚本
└── api/
    ├── jav-manager-api.exe  # 后端服务器
    ├── wwwroot/             # 前端静态文件
    ├── *.dll                # .NET 程序集
    ├── Scraper/             # 内部 Python 引擎 + vendored JavSP + venv
    ├── Data/                # SQLite 数据库（构建/更新时保留）
    ├── Logs/                # Serilog 日志（构建/更新时保留）
    └── Certs/               # 自签 HTTPS 证书（构建时保留）
```

### 代码质量检查

```bash
# 前端类型检查 + 生产构建 + lint
cd jav-manager-web
npm run build
npm run lint

# 后端编译检查
cd jav-manager-api
dotnet build
```

当前 MVP 阶段暂无自动化测试，改动通过上述命令与手动验证确认。

---

## 📁 项目结构

```
JAV_MovieManager_v2/
├── jav-manager-api/               # .NET 9 后端
│   ├── Controllers/               # REST API 端点
│   ├── Services/                  # 业务逻辑（影片查询/扫描、统计、流、工具箱）
│   │   ├── Thumbnails/            # FFmpeg 执行 / 雪碧图生成
│   │   ├── Subtitles/             # SRT/ASS → WebVTT 转换
│   │   └── Toolbox/               # 内部引擎桥接、JavSP/NewMovie 任务服务
│   ├── Models/                    # 实体模型与 DTO
│   ├── Data/                      # EF Core DbContext 与迁移
│   ├── Infrastructure/            # DatabaseInitializer、CertificateInitializer
│   ├── Middleware/                # Token 认证、限流
│   ├── Scraper/
│   │   ├── Engine/engine.py       # 内部 Python 引擎（JSONL 协议）
│   │   └── JavSP/                 # vendored JavSP + 本地 .venv（git 忽略）
│   └── Program.cs                 # 应用入口
│
├── jav-manager-web/               # React 19 前端
│   ├── src/
│   │   ├── components/
│   │   │   ├── movies/            # MovieGrid, MovieCard, MovieDetail, BlurhashImage
│   │   │   ├── player/            # VideoPlayer, ArtPlayerWrapper, NativeVideoPlayer
│   │   │   ├── filter/            # FilterPanel, SearchBar, 各筛选分区, SavedFilters
│   │   │   ├── dashboard/         # StatCards, TopChart, TrendChart, Heatmap, Watchlist
│   │   │   ├── actors/            # ActorGrid, ActorDetail, ActorProfile, ActorMoviesSection
│   │   │   ├── toolbox/           # ToolboxPage, RecruitPanel, JavSpPanel
│   │   │   ├── settings/          # SettingsViewer, MovieLibraryCard, DataBackupCard, RemoteAccessPanel
│   │   │   ├── auth/              # LoginPage
│   │   │   ├── layout/            # AppLayout, Navbar, NfoModeToggle, ScrollToTop
│   │   │   └── ui/                # shadcn/ui 基础组件
│   │   ├── services/              # API hooks（TanStack Query）
│   │   ├── stores/                # Zustand 状态管理
│   │   ├── hooks/                 # 自定义 React hooks
│   │   ├── lib/                   # 常量、storage、token、筛选请求、导出辅助
│   │   └── types/                 # TypeScript 类型定义
│   └── vite.config.ts             # build.outDir → ../jav-manager-api/wwwroot
│
├── jav-manager-tray/              # WPF 系统托盘程序
│   └── MainWindow.xaml.cs         # 托盘图标 + API 生命周期管理
│
├── build.ps1                      # 一键生产构建脚本
├── update.ps1                     # 用户端更新脚本
└── memory-bank/                   # 开发文档
    ├── architecture.md
    ├── tech-stack.md
    ├── issues.md
    └── Maintenance/               # plans.md, changelog.md
```

### 前端路由

| 路径 | 说明 |
|---|---|
| `/` | 媒体库网格（筛选、搜索、随机播放） |
| `/movie/:imdbId` | 影片详情 |
| `/play/:imdbId` | 视频播放 + 同演员推荐 |
| `/actors`, `/actor/:name` | 演员列表 / 演员详情 |
| `/toolbox` | 工具箱：关注与更新 / JavSP 刮削 |
| `/dashboard` | 统计仪表盘 |
| `/dashboard/watchlist` | 观看记录表格（排序/筛选/导出 xlsx） |
| `/settings` | 影片库、数据备份、远程访问 |
| `/login` | 远程访问登录 |

---

## 🗄️ 数据库

项目使用单文件 SQLite 数据库，位于 `publish/api/Data/jav-manager.db`（开发模式为 `jav-manager-api/Data/jav-manager.db`）。

### 核心表
| 表 | 说明 |
|---|---|
| `Movies` | 影片元数据（番号主键、标题、年份、海报/背景、文件路径、播放统计、`HasNfo`） |
| `Actors` | 演员资料（身体数据、评分） |
| `Genres` / `Tags` | 分类标签 |
| `MovieActors` / `MovieGenres` / `MovieTags` | 多对多关联 |
| `PlaybackHistories` | 播放明细（开始/结束时间、时长、完成百分比） |
| `WatchedMovies` | 观看片单快照（标题/演员/次数/时间），无外键，删库后保留 |
| `FollowedStars` | 工具箱关注老师（名称、JavBus UID 唯一） |
| `RecruitScanResults` | 最近一次 NewMovie 扫描结果 |
| `UserSettings` | 键值对应用设置与工具箱配置 |
| `AccessTokens` | 远程访问会话令牌（哈希存储） |

### 数据库结构变更

启动时 `Program.cs` 调用 `DatabaseInitializer.Initialize(db)`：执行 `EnsureCreated()` 后运行幂等 SQL 补列/补表/回填（如 `Movies.HasNfo`、`WatchedMovies`、工具箱表）。EF Core Migrations 仅保留 `InitialCreate`；新增 schema 沿用此模式（或为全新数据库补充正式迁移）：

```bash
cd jav-manager-api
dotnet ef migrations add MigrationName
dotnet ef database update
```

---

## ⚠️ 已知问题

- **H.265/HEVC** — 部分浏览器（尤其是 Windows 上的 Chromium 系）可能不支持 HEVC 硬件解码，检测到不支持会显示警告横幅；iOS/iPadOS 使用原生播放器支持 HEVC。
- **工具箱环境** — NewMovie 扫描需要 Chrome/Edge（或 Playwright Chromium）；JavSP 的 `.venv` 未随 git 跟踪，新环境需安装 JavSP 依赖以及 `playwright`、`beautifulsoup4`、`arrow`。
- **无自动化测试** — 当前通过 `npm run build`、`npm run lint`、`dotnet build` 及手动检查验证。

---

## 📄 许可证

本项目基于 **GNU General Public License v3.0** 授权。详见 [LICENSE](LICENSE)。

原始项目 [JAV_MovieManager](https://github.com/4evergaeul/JAV_MovieManager) 由 [@4evergaeul](https://github.com/4evergaeul) 创作。vendored JavSP 遵循其 GPL-3.0 + Anti-996 许可条款。

---

<p align="center">
  <sub>Built with ❤️ (and a lot of AI assistance) in 2026</sub>
</p>
