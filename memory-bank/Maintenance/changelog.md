# 变更简史

> 项目路径：`D:\Personal_file\VibeCoding\Program\JAV_MovieManager_v2`
>
> 本文记录项目各阶段的完成情况、关键决策和重要的 Debug 经验。查阅历史细节时可参考。

---

## 一、阶段时间线

| 日期 | 阶段 | 内容 |
|---|---|---|
| 2026-05-02 | A | 产品设计 |
| 2026-05-02~03 | B | MVP 开发（M0-M6，83个任务全部完成） |
| 2026-05-03 | C | 增强功能（6项：白屏修复/页面居中/Tags可点击/Dashboard/演员头像/筛选面板重设计） |
| 2026-05-03 | D | UX 增强（7项：Logo清除筛选/激活tag条/6列海报/fanart/面板右推/medium-zoom/磁吸双区域） |
| 2026-05-03 | E | 修复与增强（6项：演员头像URL/随机播放/Heatmap改版/过度滚动/回顶部/返回位置恢复） |
| 2026-05-03~06 | F | 回归修复+新功能（5项：Settings保存/过度滚动强化/返回位置恢复/同女优推荐/字幕支持） |
| 2026-05-05 | G | Remote Access 手机远程访问（14项 + 11个后续修复） |
| 2026-05-24 | H | 播放器进度条悬浮预览图（FFmpeg 雪碧图 + VTT） |
| 2026-05-24 | I | DPlayer → ArtPlayer 全量替换（原生缩略图支持） |
| 2026-05-25 | J | 缩略图增强（4项：GPU加速/渲染开关/进度通知/移动端修复） |
| 2026-06-26~27 | K | 前端视觉升级与响应式适配（Apple 风格、MovieDetail/Dashboard 移动端优化、TopChart 截断修复） |
| 2026-07-26 | L | 无 NFO / FC2 影片支持（HasNfo 列与回填、未知信息筛选修复、首帧封面懒加载） |
| 2026-08-22~24 | M | 观影片单（WatchedMovies 快照表）、Dashboard 入口卡 + 二级表格页、xlsx 导出、滚动位置管理、iOS/iPadOS 原生播放器 |
| 2026-08-25 | N | 女演员头像自动同步（gfriends 头像库） |
| 2026-08-29 | O | 骑兵/步兵库别拨杆、无 NFO 标题改用文件名描述、全站 i18n 汉化完成、筛选/搜索重构 checkpoint |
| 2026-10-09 | P | JavSP 刮削器集成（vendoring + bridge + 后端服务/端点 + 设置页栏目 + 发布打包） |

---

## 二、关键决策

| 决策 | 原因 |
|---|---|
| 全面重写 | 旧项目技术栈过时（React 17, EF6, .NET 5），重写成本低于改造 |
| shadcn/ui 替代 Ant Design | Tailwind 生态 |
| ArtPlayer 替代 DPlayer + PotPlayer | 浏览器内播放 + 原生缩略图 + 移动端手势 |
| Zustand 替代 Redux | 轻量，适合此规模 |
| 保留 NFO 扫描入库 | 旧项目核心入库方式 |
| Remote Access 默认关闭（由 `appsettings.json` 控制） | 安全优先，主动开启；当前仓库配置为 `Enabled=true` |
| Kestrel 双端口 (HTTPS+HTTP) | Android Chrome 自签证书兼容（code 4 错误） |
| iOS/iPadOS 用原生 `<video>`，其余用 ArtPlayer | 系统播放器原生支持 AirPlay/PiP/HEVC |
| 无 NFO 影片复用 `HasNfo=false` 作为"步兵"档位 | 不新增来源列即可支持骑兵/步兵切换，语义为"有无 NFO 元数据" |
| 观影片单使用独立快照表 `WatchedMovies` | 影片删库后观看记录仍保留（只增不减的观看档案），与 Movie 无外键 |
| JavSP 采用仓库内 vendoring + 独立子进程桥接（方案 A） | JavSP 导入时有全局副作用（覆盖 print/解析 argv/固化配置），且复用了现有 NFO→rescan 入库管道，零 DB schema 变更 |
| JavSP 只补影片元数据，演员头像沿用 gfriends | 避免两套头像体系重叠 |
| 演员头像同步采用同步阻塞端点 | 库规模小、几十名演员几秒完成，不引入后台任务框架 |
| 前端全站中文化 | 原 C08 待办完成，设置/托盘/后端提示同步汉化 |

---

## 三、重要 Debug 记录摘要

### 启动问题
- **TrayApp 浏览器无法连接**: `dotnet run --urls` 参数无效 + `launchSettings.json` 覆盖端口 → 用 `ASPNETCORE_URLS` 环境变量 + `--no-launch-profile` + `Program.cs` 显式 `app.Urls.Add()`
- **stdout 缓冲区死锁**: TrayApp 重定向 stdout 但不读取 → 管道满 → API 阻塞 → 移除 `RedirectStandardOutput`
- **WPF PublishSingleFile 崩溃**: WPF 不兼容单文件 → 移除 TrayApp 的 `PublishSingleFile`

### 发布问题
- **Serilog + Trimming 崩溃**: `PublishTrimmed=true` 裁剪 Serilog 运行时类型 → 移除 Trimming
- **SQLite Data 目录不存在**: 相对路径 `Data/jav-manager.db` → `EnsureCreated()` 前自动创建目录
- **构建中断残留 `.preserve` 目录**: 构建脚本清理 `publish/api` 时保留 Data/Logs/Certs，改为 `.preserve` 临时重命名；中断后下次启动自动恢复
- **Clear-Directory 删除失败**: 管道传递 `DirectoryInfo` 在 PS 5.1 下失效 → 改用 `Get-ChildItem` 逐条 `Remove-Item -LiteralPath`
- **构建时文件被运行实例锁住**: 构建前 `Stop-RunningApp` 停止 jav-manager-api/tray 再清理
- **JavSP venv 发布缺失**: `dotnet publish` 不复制 `.venv`（被 gitignore/非内容文件）→ 构建脚本显式复制 `Scraper/`；目标已存在时 `Copy-Item` 会套层为 `Scraper/Scraper/...` → 复制前先删除目标目录

### 前端问题
- **Settings 页面转圈**: React 19 + RHF `watch()` 不兼容 → 改用 `Controller` 组件
- **Settings 保存失败**: `return Ok()` 空 body → `return Ok(new { success = true })`
- **返回位置恢复死锁**: 骨架屏无 `ref={containerRef}` → ResizeObserver 永不触发 → ref 容器始终渲染
- **设置页保存后按钮不置灰**: 保存成功后未 `reset(data)` → 补充重置表单 dirty 状态

### Remote Access 问题
- **手机白屏 `N.slice is not a function`**: 原生 `fetch` 不注入 token → 401 返回 JSON 被当数组 → 改用 `fetchJson`
- **iOS 隐私模式崩溃**: `localStorage` 直接访问抛异常 → 全部 try-catch 包装
- **Android Chrome 视频 code 4**: 自签 HTTPS 证书被 Chrome 媒体引擎拒绝 → HTTP:5001 双端口
- **图片/视频不加载**: `<img>` 不走 `fetchJson` 不带 token → 后端支持 `?token=` query 参数

### 播放器问题
- **DPlayer 缩略图不显示**: DPlayer v1.27.1 npm 包不支持 thumbnails → 全量迁移 ArtPlayer
- **ArtPlayer 缩略图参数**: 需直接传入雪碧图 URL + number/column/width/height，非 VTT → 新增 `preview-info` API
- **iOS 原生字幕**: 后端 `/subtitle` 统一输出 `text/vtt`（iOS `<track>` 强制要求该 MIME）

### 缩略图增强问题（阶段 J）
- **双显卡选集成显卡**: `-hwaccel auto` 在多 GPU 系统优先 iGPU → 改为 cuda → d3d11va → auto → cpu 优先级链逐个尝试
- **FFmpeg 进度解析失败（进度保持0%）**: `out_time=HH:MM:SS.123456` 小数点后是微秒（6位），误当毫秒导致溢出 → 改用 `out_time_ms`（纯微秒整数）解析
- **Android Chrome Mixed Content 阻塞缩略图**: `getMediaUrl()` 为 Android 降级所有请求到 HTTP:5001 → `fetch()` 从 HTTPS 页面请求 HTTP 被浏览器拦截 → `ArtPlayerWrapper` 改用 `API_BASE`（HTTPS）直连 `/preview-info` 和 `/preview.jpg`，仅视频流保留 HTTP 通道

### 无 NFO / FC2 影片（阶段 L）
- **未知信息筛选误标**: 新增 `HasNfo` 列后旧数据默认 0，导致有元数据的影片被误判为"未知信息" → `BackfillHasNfo` 启动时按元数据特征幂等回填为 1
- **无封面 FC2 影片无海报**: 无 NFO 影片无 poster 文件 → `ImageController` 懒生成视频首帧作为封面
- **无 NFO 影片标题可读性**: 直接显示番号不直观 → `BuildOrphanTitle` 从文件名提取中日文描述，剔除编码噪声后回退番号

### JavSP 集成（阶段 P）
- **不能 in-process import**: `import javsp.print` 会全局覆盖 `print`；`javsp.config` 导入即用 argparse 解析 `sys.argv`；抓取器导入时固化 proxy 配置 → 必须独立子进程
- **代理注入时机**: JavSP 抓取器在 import 时读取 `JAVSP_NETWORK_PROXY_SERVER`，若在 import 后才设置则代理不生效（国内直连必失败）→ 必须在 `bridge.py` 导入 JavSP 前写入环境变量；同时保留真实 argv、仅在 import 期间替换 `sys.argv`，main 中再恢复供 argparse 解析
- **JavSP NFO 字段缺失**: JavSP 不写 `<year>`/`<release>`，写的是 `<premiered>` → bridge 写 NFO 时补齐，否则年份错/发行日期空
- **文件被移动**: JavSP 默认 `move_files: true` 会搬运视频 → bridge 关闭 `move_files`
- **有码/无码标签写反**: JavSP `datatype.py` 已知缺陷 → bridge 不直接信任该字段

### 筛选/搜索重构（阶段 O 基线）
- **搜索失效**: 前端曾发 `GET /movies/search` 与后端 `POST` 不匹配且异常被吞 → 已对齐 POST，搜索改为大小写折叠、单字可搜
- **SQLite `Contains` 大小写敏感**: EF Core 在 SQLite 下 `Contains` 翻成二进制比较，英文番号小写搜不到 → 统一 `ToLower()` 后比较
- **播放次数排序静默失效**: 前端值/后端 switch 键不一致 → 统一为 `playcount`
- **筛选无变化不刷新**: `MovieGrid` 的 `filterKey` 曾缺少字段 → 现包含全部筛选维度

### Git 分支事故（2026-06-23 ~ 2026-06-26）

- **起因**: 前端优化工作在 orphan 分支 `feature/apple-tv-style` 上开发，该分支无共同祖先与 `main` 隔离
- **事故链**: `git checkout -f main` 强制丢弃所有未追踪改动 → `.git` 目录丢失 → `git init` 重建，reflog/dangling objects 全部归零 → 旧 `origin/master` 覆盖工作区，所有前端优化工作消失
- **救援**: GitHub 上 `feature/apple-tv-style` 保留了全部 5 个 commit（6/23~6/24），通过 `git reset --hard 8ddd7cc` + `git push --force origin main:master` + `git push --delete feature/apple-tv-style` 恢复
- **教训**:
  1. 禁止在 orphan 分支做 feature 开发 — 仅适用于新建独立项目
  2. 频繁 commit + push 到远程分支 — 即使代码未完成，push 就是保险
  3. 禁用 `git checkout -f` — 用 `git stash` + `git checkout` 代替
  4. 切换分支前先 push — 永远有远程备份
  5. 不要在有未提交改动时切换分支 — 先 commit 或 stash

---

## 四、当前工作区状态（2026-12-19）

- 已提交到 `93b7f69`（JavSP 集成第 5 步打包修复）。
- 未提交改动：`jav-manager-api/Scraper/JavSP/bridge.py` 的代理/argv 修复（导入 JavSP 前注入代理环境变量、保留并恢复真实 argv）。
- 未跟踪报告：`feasibility-report-javsp-integration.md`、`feasibility-report-actor-avatar-auto-sync.md`、`recon-report-filter-and-search.md`、`recon-report-infantry-domestic-movies.md` 等。
- 待解决问题列表已清空（原 C08 已由 i18n 提交完成；J01 不再跟踪）。

---

## 五、变更记录

| 日期 | 变更 |
|---|---|
| 2026-05-25 | 从原 progress.md + debug-records.md + plans.md 精简合并创建 |
| 2026-05-25 | 阶段 J 完成：GPU加速(cuda/d3d11va链) + Settings渲染开关 + sonner进度toast + 移动端缩略图MixedContent修复 |
| 2026-06-26 | Git 分支事故复盘：orphan 分支操作失误导致代码全部丢失，通过 GitHub 远程分支恢复 |
| 2026-12-19 | 记忆库与代码同步：补充阶段 K~P 时间线、关键决策、Debug 记录；清除待解决问题；更新 architecture/tech-stack 至当前实际代码 |
