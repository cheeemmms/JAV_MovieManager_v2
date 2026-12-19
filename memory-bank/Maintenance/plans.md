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
- 数据库表: 单数 (`Movie` / `WatchedMovie`)
- Movie PK: `ImdbId` (string, e.g. "ABCD-123")

### 代码风格

- C#: file-scoped namespace, primary constructor 优先
- TypeScript: interface 优于 type，函数组件 `export function Xxx()`
- 不添加冗余注释，代码自解释
- API_BASE 从 `@/lib/constants` 导入，不硬编码
- Path alias: `@/` → `src/`

### 架构约定

- 后端: Controllers → Services → EF Core → SQLite
- 前端: Zustand stores (UI状态: filterStore/themeStore/playerStore/shuffleStore) + TanStack Query (服务端数据)，不混用
- 端口: API 5000, Vite dev 5173 (proxy `/api`、`/images` → 5000)
- 数据库: 当前为 `EnsureCreated()` + `Program.cs` 启动期幂等 SQL 补列/建表/回填（Migrations 仅 InitialCreate）；新增 schema 变更沿用此模式或补正式 migration
- Remote Access: 当前 `appsettings.json` 配置 `Enabled=true`；开启后 HTTPS:5000 + HTTP:5001(媒体) + Token 认证（由配置控制，代码逻辑不变）
- ImdbId 正则: `[A-Z]{4}-\d{3,}`（另有宽松正则 `[A-Z]{3,5}-\d{2,5}` 与 FC2 正则）
- 前端 UI 文案已全站中文化（i18n 完成）

### 前端关键模式

- **图片/视频 URL**: 使用 `getMediaUrl()` 注入 `?token=` query（Remote Access / Android HTTP 媒体通道兼容）
- **API 请求**: 统一使用 `fetchJson`，不直接 `fetch`
- **storage 操作**: 全部 try-catch 安全包装（iOS 隐私模式兼容）
- **表单**: React Hook Form 使用 `Controller`（React 19 兼容）
- **移动端**: `@media (hover: hover)` 限定 hover 效果
- **播放器**: 桌面端 ArtPlayer；iOS/iPadOS 使用 `NativeVideoPlayer` 原生 `<video>`（系统控件/AirPlay/PiP/HEVC）；触屏跳过预览 toast 生成
- **滚动位置**: 前进回顶由 `ScrollToTop` 处理；POP 后退由 `scrollRestore` + `MovieGrid` 精确恢复
- **库别拨杆**: `NfoModeToggle` 写入 `filterStore.nfoMode` (`all`/`withNfo`/`noNfo`)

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
  url: spriteUrl,    // 雪碧图 URL
  number: count,     // 总缩略图数
  column: 10,        // 列数
  width: 160,        // 单格宽度
  height: 90,        // 单格高度
}
```

### Kestrel 双端口（Remote Access）

HTTPS:5000（页面 + API）+ HTTP:5001（媒体，Android Chrome 自签证书兼容）。`Program.cs` 中按 `RemoteAccess:Enabled` / `UseHttps` 条件绑定。

### Token 认证双通道

`X-Auth-Token` header（API 请求）+ `?token=` query（`<img>`/`<video>` 等浏览器原生加载）。

### JavSP 子进程桥接

- 永远不要在 .NET 进程内 import JavSP；通过 `Process.Start` 运行 `Scraper/JavSP/.venv/Scripts/python.exe bridge.py --dir ...`。
- 代理必须在 JavSP import 前通过 `JAVSP_NETWORK_PROXY_SERVER` 注入；`bridge.py` 临时替换 `sys.argv` 防污染，main 中恢复。
- bridge 写 NFO + 图片到影片目录（`move_files: false`，补 `<year>`/`<release>`），完成后复用 `FileScannerService` + `MovieService` rescan。
- 后台任务进度用静态 `ConcurrentDictionary` + 前端轮询（`JavScraperService` / `PreviewThumbnailService` 同范式）。

### 无 NFO / FC2 影片

- 扫描命中番号正则但无 NFO → `HasNfo = false`，标题取文件名中文描述，无封面时 `ImageController` 懒生成首帧。
- `HasNfo` 是前端 `nfoMode`（骑兵/步兵）的判定依据，新增数据需保持正确赋值，旧库由 `BackfillHasNfo` 幂等回填。

### 观影片单快照

- `WatchedMovie` 与 `Movie` 无外键；播放开始 upsert 并计数，进度上报按时长差值累加。
- 影片删库不删快照；查询时实时计算 `InLibrary`（影片/演员是否仍在库）。

### 启动期幂等 Schema 补丁

`Program.cs` 在 `EnsureCreated()` 后执行：
- `EnsureSchemaColumns`：PRAGMA 检查列存在则跳过，否则 `ALTER TABLE`；
- `BackfillHasNfo`：按元数据特征把旧数据回填为 1；
- `EnsureWatchedMovieTable` + `BackfillWatchedMovies`：`CREATE TABLE IF NOT EXISTS` + `INSERT OR IGNORE` 从 PlaybackHistory 回填。

---

## 四、变更记录

| 日期 | 变更 |
|---|---|
| 2026-05-25 | 从原 plans.md（1135行）精简为规范模板（~120行），历史阶段方案归档至 changelog.md |
| 2026-12-19 | 同步当前代码：更新前端/架构/模式约定，补充 JavSP 桥接、无 NFO 影片、观影片单、幂等 schema 补丁等模式 |
