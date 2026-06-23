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

---

## 二、关键决策

| 决策 | 原因 |
|---|---|
| 全面重写 | 旧项目技术栈过时（React 17, EF6, .NET 5），重写成本低于改造 |
| shadcn/ui 替代 Ant Design | Tailwind 生态 |
| ArtPlayer 替代 DPlayer + PotPlayer | 浏览器内播放 + 原生缩略图 + 移动端手势 |
| Zustand 替代 Redux | 轻量，适合此规模 |
| 保留 NFO 扫描入库 | 旧项目核心入库方式 |
| Remote Access 默认关闭 | 安全优先，主动开启 |
| Kestrel 双端口 (HTTPS+HTTP) | Android Chrome 自签证书兼容（code 4 错误） |
| 移动端原生 `<video>` + 桌面端 ArtPlayer | HEVC 解码兼容性 |

---

## 三、重要 Debug 记录摘要

### 启动问题
- **TrayApp 浏览器无法连接**: `dotnet run --urls` 参数无效 + `launchSettings.json` 覆盖端口 → 用 `ASPNETCORE_URLS` 环境变量 + `--no-launch-profile` + `Program.cs` 显式 `app.Urls.Add()`
- **stdout 缓冲区死锁**: TrayApp 重定向 stdout 但不读取 → 管道满 → API 阻塞 → 移除 `RedirectStandardOutput`
- **WPF PublishSingleFile 崩溃**: WPF 不兼容单文件 → 移除 TrayApp 的 `PublishSingleFile`

### 发布问题
- **Serilog + Trimming 崩溃**: `PublishTrimmed=true` 裁剪 Serilog 运行时类型 → 移除 Trimming
- **SQLite Data 目录不存在**: 相对路径 `Data/jav-manager.db` → `EnsureCreated()` 前自动创建目录

### 前端问题
- **Settings 页面转圈**: React 19 + RHF `watch()` 不兼容 → 改用 `Controller` 组件
- **Settings 保存失败**: `return Ok()` 空 body → `return Ok(new { success = true })`
- **返回位置恢复死锁**: 骨架屏无 `ref={containerRef}` → ResizeObserver 永不触发 → ref 容器始终渲染

### Remote Access 问题
- **手机白屏 `N.slice is not a function`**: 原生 `fetch` 不注入 token → 401 返回 JSON 被当数组 → 改用 `fetchJson`
- **iOS 隐私模式崩溃**: `localStorage` 直接访问抛异常 → 全部 try-catch 包装
- **Android Chrome 视频 code 4**: 自签 HTTPS 证书被 Chrome 媒体引擎拒绝 → HTTP:5001 双端口
- **图片/视频不加载**: `<img>` 不走 `fetchJson` 不带 token → 后端支持 `?token=` query 参数

### 播放器问题
- **DPlayer 缩略图不显示**: DPlayer v1.27.1 npm 包不支持 thumbnails → 全量迁移 ArtPlayer
- **ArtPlayer 缩略图参数**: 需直接传入雪碧图 URL + number/column/width/height，非 VTT → 新增 `preview-info` API

### 缩略图增强问题（阶段 J）
- **双显卡选集成显卡**: `-hwaccel auto` 在多 GPU 系统优先 iGPU → 改为 cuda → d3d11va → auto → cpu 优先级链逐个尝试
- **FFmpeg 进度解析失败（进度保持0%）**: `out_time=HH:MM:SS.123456` 小数点后是微秒（6位），误当毫秒导致溢出 → 改用 `out_time_ms`（纯微秒整数）解析；但实际运行时 -progress stdout 可能被 `-hwaccel` 阻塞，仍需进一步调试
- **Android Chrome Mixed Content 阻塞缩略图**: `getMediaUrl()` 为 Android 降级所有请求到 HTTP:5001 → `fetch()` 从 HTTPS 页面请求 HTTP 被浏览器拦截 → `ArtPlayerWrapper` 改用 `API_BASE`（HTTPS）直连 `/preview-info` 和 `/preview.jpg`，仅视频流保留 HTTP 通道

---

## 四、变更记录

| 日期 | 变更 |
|---|---|
| 2026-05-25 | 从原 progress.md + debug-records.md + plans.md 精简合并创建 |
| 2026-05-25 | 阶段 J 完成：GPU加速(cuda/d3d11va链) + Settings渲染开关 + sonner进度toast + 移动端缩略图MixedContent修复 |
