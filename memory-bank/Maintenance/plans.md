# 实施方案规范

> 项目路径：`D:\Personal_file\VibeCoding\Program\JAV_MovieManager_v2`
>
> **本文角色**：新功能/新阶段的代码级实施方案模板。历史阶段的方案已归档至 [changelog.md](./changelog.md)。

---

## 一、文档模板

新增阶段时，按以下结构编写方案：

```markdown
## 阶段 X：功能名称

> 创建日期：YYYY-MM-DD
> 目标：一句话描述
> 核心方案：技术路线概述
> 约束：不改动原有功能 / 仅新增文件 / 等

### 需求清单

| # | 需求 | 优先级 | 说明 |
|---|------|--------|------|

### 后端任务

| # | 项目 | 文件 | 操作 | 状态 |
|---|------|------|------|------|

### 前端任务

| # | 项目 | 文件 | 操作 | 状态 |
|---|------|------|------|------|

### 涉及文件汇总

| 文件 | 操作 | 说明 |
|---|---|---|
```

---

## 二、项目代码规范

### 命名

- C#: PascalCase (`MovieService.cs`)
- TypeScript 组件: PascalCase (`MovieCard.tsx`)
- TypeScript 工具: camelCase (`api.ts`)
- API 路由: 小写复数 (`/api/movies`)
- 数据库表: 单数 (`Movie` / `WatchedMovie` / `FollowedStar` / `RecruitScanResult`)
- Movie PK: `ImdbId` (string, e.g. "ABCD-123")

### 代码风格

- C#: file-scoped namespace, primary constructor 优先（Controller/Service/Middleware 均已使用）
- TypeScript: interface 优于 type，函数组件 `export function Xxx()`；React 19 UI 组件直接用函数组件（不再套 forwardRef）
- 不添加冗余注释，代码自解释
- API_BASE 从 `@/lib/constants` 导入，不硬编码
- Path alias: `@/` → `src/`
- 新功能/重构后必须通过 `npm run build`、`npm run lint`、`dotnet build`（当前无自动化测试）

### 架构约定

- 后端: Controllers → Services → EF Core → SQLite；启动初始化在 `Infrastructure/DatabaseInitializer.cs`
- 前端: Zustand stores (UI: filterStore/themeStore/playerStore/shuffleStore) + TanStack Query (服务端数据)，不混用
- 端口: API 5000, Vite dev 5173 (proxy `/api`、`/images` → 5000)
- 数据库: `EnsureCreated()` + 启动期幂等 SQL 补列/补表/回填（Migrations 仅 InitialCreate）；新增 schema 沿用此模式或补正式 migration
- Remote Access: 当前 `appsettings.json` 配置 `Enabled=true`（HTTPS:5000 + HTTP:5001 + Token）；逻辑不变
- ImdbId 正则: `[A-Z]{4}-\d{3,}`（另有宽松 `[A-Z]{3,5}-\d{2,5}` 与 FC2 正则）
- 前端 UI 文案已全站中文化
- 顶栏顺序：影片 · 演员 · 工具箱 · 统计 · 设置

### 前端关键模式

- **图片/视频 URL**: 使用 `getMediaUrl()` 注入 `?token=` query（Remote Access / Android HTTP 媒体通道兼容）
- **API 请求**: 统一使用 `fetchJson`，不直接 `fetch`
- **storage/token**: 使用 `@/lib/storage`（localStore/sessionStore，全部 try-catch）与 `@/lib/authToken`
- **筛选请求**: 使用 `@/lib/filterRequest` 的 `createFilterRequest()` + `@/services/filterApi` 的 `filterMovies()`
- **表单**: React Hook Form 使用 `Controller` / `FormProvider`（React 19 兼容）
- **移动端**: `@media (hover: hover)` 限定 hover 效果
- **播放器**: 桌面端 ArtPlayer；iOS/iPadOS 使用 `NativeVideoPlayer` 原生 `<video>`；触屏跳过预览 toast 生成
- **滚动位置**: 前进回顶由 `ScrollToTop`；POP 后退由 `scrollRestore` + 页面内部逻辑恢复
- **库别拨杆**: `NfoModeToggle` → `filterStore.nfoMode` (`all`/`withNfo`/`noNfo`)
- **轮询任务**: 用 TanStack Query `refetchInterval`（如 recruit status）或自定义 hook（`useJavspRunner` 800ms 增量拉日志）

---

## 三、常用技术模式

### FFmpeg 缩略图生成

```
ffmpeg -y -i input.mp4 -vf "fps=1/10,scale=160:90,tile=10xN" -q:v 5 -an sprite.jpg
```
输出到 `<影片目录>/.preview/<ImdbId>-sprite.jpg` + `<ImdbId>-thumbnails.vtt`

### ArtPlayer 缩略图配置

```ts
option.thumbnails = {
  url: spriteUrl,
  number: count,
  column: 10,
  width: 160,
  height: 90,
}
```

### Kestrel 双端口（Remote Access）

HTTPS:5000（页面 + API）+ HTTP:5001（媒体）。`Program.cs` 按 `RemoteAccess:Enabled` / `UseHttps` 条件绑定。

### Token 认证双通道

`X-Auth-Token` header + `?token=` query。

### 内部抓取引擎（NewMovie + JavSP）

- 入口：`Scraper/Engine/engine.py --input <json>`，由 `ToolboxEngine` 以子进程启动（Python: `Scraper/Runtime/python/python.exe`，便携运行时；工作目录 `Scraper/JavSP`）。启动前 `ToolboxEngine` 单例缓存式自检：关键模块 import + `sys.prefix == sys.base_prefix`；子进程移除 `PYTHONHOME/PYTHONPATH` 并设 `PYTHONNOUSERSITE=1`。
- 便携运行时：官方 Python 3.11.9 embeddable（`Scraper/Runtime/python`，修改 `python311._pth` 启用 `Lib\site-packages` 与 `import site`），由 `Scraper/prepare-runtime.ps1` 按 `Scraper/requirements-runtime.txt` 用 uv 安装（支持 `-IndexUrl` 指定 PyPI 镜像，marker 按 Python 版本 + 清单哈希跳过重复安装）；`Runtime/` gitignore，不依赖本机 Python，旧 `JavSP/.venv` 已废弃。
- 协议：stdout JSONL（`log/progress/result/done/error`）；stderr 非 JSON 行作为 warn/error 日志。新增功能保持事件结构向后兼容。
- 配置：
  - 输入 JSON 由 .NET 生成（`ToolboxEngine.Start(payload)`，camelCase）。
  - JavSP 配置：引擎读 vendored `config.yml`，与设置覆盖深度合并写入临时 YAML，再通过 `sys.argv=['engine','-c',temp]` 在 import `javsp.config` 前让 confz 加载；**代理写入 `network.proxy_server`**。
  - JavSP 模块永远只在子进程内导入；NewMovie 使用 playwright + bs4 + arrow（动态探测系统 Chrome/Edge：注册表 App Paths、PATH、`PROGRAMFILES`/`LOCALAPPDATA` 等标准目录；不硬编码盘符/用户目录，Playwright Chromium 仅作未随包的回退）。
- NewMovie（`newmovie_scan`）：遍历关注名单抓 JavBus 女优页，日期过滤 + 排除 VR；结果由 `ToolboxRecruitService` 保存到 `RecruitScanResults`，并更新 `Toolbox:Recruit:LastRunDate`。前端手动点击经 `POST /api/toolbox/recruit/open` 由服务端在默认浏览器分批打开（仅 javbus.com）。
- JavSP（`javsp_scan`）：.NET 用 `FileScannerService.ScanFiles(scanDir,-1,true)` 生成 targets；引擎按 `get_id(videoPath)` 远程查询、用管理器 `imdbId` 落盘。写 NFO `{imdbId}.nfo`（title 首 token=imdbId，补 year/release），引擎临时下载 `{imdbId}-fanart.jpg` 并用 JavSP cropper（默认比例 1.42）从 fanart 裁剪 `{imdbId}-poster.jpg`；`ApplyResultsAsync` 落盘时最终统一改名为 `fanart.jpg` / `poster.jpg`（与旧库一致）。
- 自动入库：`ToolboxJavspService.ApplyResultsAsync` 将源文件移入 `落盘目录/<女优|#未知女优>/[<imdbId>] <标题>/`（含 NFO/图片/同名字幕），再 `MovieService.InsertMoviesAsync(..., forceUpdate:true)`；**禁止用子目录结果做 DeleteNonExistentMoviesAsync**。源已在落盘目录内则不移动。
- 目录约定：`scanDirectory` = 待刮削/整理来源（默认空，填写持久化）；`libraryDirectory` = 落盘目录（默认解析为 `MovieDirectory`）。
- 设置存储：`UserSettings` key `Toolbox:JavSP:Settings`（JSON `ToolboxJavspSettings`）；旧 `JavSP:ProxyPort` 仅在无新设置时迁移为 `proxyUrl`。
- 任务状态/日志为内存（单例服务，日志上限 3000，`_nextLogSeq` 跨运行递增），重启丢失；所有任务需可停止（杀进程树）。

### 无 NFO / FC2 影片

- 扫描命中番号但无 NFO → `HasNfo=false`，标题取文件名中文描述，无封面时 `ImageController` 懒生成首帧。
- 刮削 FC2 时：管理器 ID（如 `FC2-PPV-xxx` / `PPV-48215`）作为 DB/NFO/图片主键，JavSP 远程查询号由 `get_id(file)` 得出；不要互相覆盖。

### 观影片单快照

- `WatchedMovie` 无外键；播放开始 upsert 并计数，进度上报按时长差值累加；删库保留快照。

### 影片删除（回收站）

- `DELETE /api/movies/{imdbId}` → `MovieService.DeleteMovieAsync`：收集 `MovieLocation` 以 `|` 分隔的全部视频、DB 记录的 poster/fanart、同目录 `{番号}`/`{视频同名}` NFO 与同名字幕、`{番号}-poster/fanart.jpg`、`{视频同名}-poster/fanart.jpg`、`.preview/{番号}-*`；仅在目录内无其他视频时才纳入通用 poster/fanart/`*poster*`/`*fanart*` 图片和顶部 NFO，避免误删共享目录其他影片/无关文件。
- 文件通过内置 `Microsoft.VisualBasic.FileIO.FileSystem.DeleteFile(..., RecycleOption.SendToRecycleBin)` 移入 Windows 回收站；仅允许 `DriveType.Fixed`，否则返回 409 且不执行删除；任一文件失败返回 409 并保留 DB 记录。
- 全部文件成功后再删除 Movie（级联 PlaybackHistory，保留 WatchedMovie）并复用孤儿 Actor/Genre/Tag 清理；随后仅移除变空的 `.preview` 和影片自身目录，不递归删除上层/共享目录。
- 前端详情页删除按钮需确认弹窗；成功后 toast、刷新查询并返回上一页，失败 toast 展示后端 `error` 且不改动当前影片。

### 启动期幂等 Schema 补丁

`DatabaseInitializer.Initialize(db)` 在 `EnsureCreated()` 后执行：
- `EnsureDataDirectory` → `EnsureSchemaColumns`（Movies.HasNfo）→ `BackfillHasNfo`
- `EnsureWatchedMovieTable` + `BackfillWatchedMovies`
- `EnsureToolboxTables`（FollowedStars + IX_FollowedStars_JavbusId + RecruitScanResults）

### 前端组件拆分模式（本轮重构）

- 大页面拆 orchestrator + 子组件/自定义 hooks；表单使用 `FormProvider` + 共享 schema/字段组件。
- 避免 effect 内同步 setState：用子组件初始 props、state 派生（如按 scannedAt key）或事件处理。
- 乐观/轮询更新注意取消/清理；停止/失败状态展示要明确。

---

## 四、变更记录

| 日期 | 变更 |
|---|---|
| 2026-05-25 | 从原 plans.md（1135行）精简为规范模板（~120行），历史阶段方案归档至 changelog.md |
| 2026-12-19 | 同步当前代码：更新前端/架构/模式约定，补充 JavSP 桥接、无 NFO 影片、观影片单、幂等 schema 补丁 |
| 2026-12-19 | 同步重构与工具箱：内部 Python 引擎 JSONL 协议、NewMovie/JavSP 工具箱 API、目录语义、自动落盘入库、poster 裁剪、组件拆分模式 |
| 2026-12-27 | 同步 Issue #6：收藏筛选一键开关与详情页回收站删除模式（关联文件/共享目录安全/失败保留 DB） |
| 2026-12-27 | 同步记忆库：PR #7 合并状态、`publish/` 构建测试与暂定版本 v3.1.1（不发布） |
| 2026-12-27 | 分支 `fix/v3.1.2-bugfixes`：从 PR #11 精选纯 Bug 修复（不纳入自动检修/降门槛自动入库），暂定版本更新为 v3.1.2（不发布） |
| 2026-12-27 | PR #13 squash 合并至 main（`3c38786`）；`publish/` 构建并由维护者测试通过；记忆库同步、session 收尾 |
| 2026-12-31 | 记忆库状态同步：最新提交 `8807df4`（PR #15）；登记开放任务 Issue #10（v3.3.0 自动检修）；无代码变更 |
| 2026-12-31 | 实施完成：移除播放进度%与自动续播（方案A）；`fix/remove-playback-progress-resume` 分支，lint/build/dotnet/`build.ps1` 通过并验收 |
| 2026-12-31 | PR #16 已 squash 合并至 main（`22b306e`） |
