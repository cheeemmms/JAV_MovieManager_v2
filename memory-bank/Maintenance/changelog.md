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
| 2026-10-09 | P | 旧 JavSP 集成（vendoring + bridge + 设置页卡片 + 打包） |
| 2026-12-19 | Q | 去冗余重构（branch `refactor/grand-rewrite`）：删除死代码/依赖、拆分大文件、统一前端存储/token/filterRequest/后端 SettingsStore/启动初始化/缩略图与字幕模块、primary constructor、修复原 lint 错误；代码量 10633→9352 行（-12%） |
| 2026-12-19 | R | 顶栏新增“工具箱”：关注与更新（NewMovie 网页管理+检查更新）+ JavSP 刮削（运行页/日志窗口/设置页）；内部 Python 引擎 `Scraper/Engine/engine.py`；移除旧 JavScraperService/ScraperController/设置页卡片 |
| 2026-12-19 | S | 完善工具箱：扫描目录/落盘目录分离与持久化；刮削后自动移动到落盘目录并直接入库；修复 poster 直接从 fanart 复制的问题（改为 JavSP 1.42 比例裁剪） |
| 2026-12-19 | T | 修复顶栏搜索（cmdk 显式 `value` + `shouldFilter=false`）；新增设置页数据备份（`/api/data/export|import`：观看明细/片单快照/工具箱配置/整体设置 JSON 导出导入） |
| 2026-12-27 | V | 收藏筛选一键开关（筛选面板/激活筛选条/已保存筛选）与详情页影片删除（确认弹窗、回收站、关联文件清理、共享目录安全）；Issue #6 / PR #7 已合并至 main（`3d148ea`） |

---

## 二、关键决策

| 决策 | 原因 |
|---|---|
| 全面重写 | 旧项目技术栈过时（React 17, EF6, .NET 5），重写成本低于改造 |
| shadcn/ui 替代 Ant Design | Tailwind 生态 |
| ArtPlayer 替代 DPlayer + PotPlayer | 浏览器内播放 + 原生缩略图 + 移动端手势 |
| Zustand 替代 Redux | 轻量，适合此规模 |
| 保留 NFO 扫描入库 | 旧项目核心入库方式（设置页手动扫描仍保留） |
| Remote Access 默认关闭（由 `appsettings.json` 控制） | 安全优先，主动开启；当前仓库配置为 `Enabled=true` |
| Kestrel 双端口 (HTTPS+HTTP) | Android Chrome 自签证书兼容（code 4 错误） |
| iOS/iPadOS 用原生 `<video>`，其余用 ArtPlayer | 系统播放器原生支持 AirPlay/PiP/HEVC |
| 无 NFO 影片复用 `HasNfo=false` 作为"步兵"档位 | 不新增来源列即可支持骑兵/步兵切换 |
| 观影片单使用独立快照表 `WatchedMovies` | 影片删库后观看记录仍保留；与 Movie 无外键 |
| 演员头像同步采用同步阻塞端点 | 库规模小；不引入后台任务框架 |
| 前端全站中文化 | 原 C08 待办完成 |
| NewMovie + JavSP 作为“内部 Python 引擎”接入工具箱 | 后端拥有数据/状态/任务；Python 仅作为执行器（JavSP import 副作用要求必须子进程）；不再走 NFO 桥接契约；不放进设置页 |
| 工具箱拆成“关注与更新”“JavSP 刮削”两个独立工具 | 遵循用户实际工作流：NewMovie 只管关注名单/发现新作并开浏览器；JavSP 只管刮削并提供日志/设置前端 |
| 工具箱顶栏顺序：影片·演员·工具箱·统计·设置 | 与最终确认一致 |
| JavSP 刮削目标由 .NET 驱动（传入 imdbId/videoPath） | 解决旧 bridge 的 FC2-PPV 被过滤、JavSP 番号与管理器主键不一致问题 |
| 扫描目录与落盘目录分离 | 扫描目录=待整理文件来源（默认空、填写持久化）；落盘目录=最终影片目录（默认设置页 `MovieDirectory`） |
| 刮削后自动移动并直接入库 | 免去设置页全库扫描耗时与破坏性 rescan；移动到 `落盘目录/<女优|#未知女优>/[番号] 标题/` 并更新/插入 DB |
| poster 由 fanart 裁剪生成（默认 1.42） | 与旧 JavSP/现有片库海报规格一致；此前误用直接复制 fanart |
| 单影片删除使用 Windows 回收站（内置 Microsoft.VisualBasic，不新增依赖），仅固定磁盘允许 | 防止误删可恢复；网络共享/不支持回收站的磁盘拒绝并保留 DB 记录 |

---

## 三、重要 Debug 记录摘要

### 启动/发布
- **TrayApp 浏览器无法连接**: `dotnet run --urls` 无效 + launchSettings 覆盖端口 → 使用 `ASPNETCORE_URLS` + `--no-launch-profile` + 显式 `app.Urls.Add()`
- **stdout 缓冲区死锁**: TrayApp 重定向 stdout 不读取 → 移除 `RedirectStandardOutput`
- **WPF PublishSingleFile 崩溃**: 移除 `PublishSingleFile`
- **Serilog+Trimming 崩溃**: 移除 Trimming
- **SQLite Data 目录不存在**: EnsureCreated 前自动创建目录
- **构建中断 .preserve 残留**: 下次启动 Restore-Preserve 恢复
- **Clear-Directory 失败**: 改用 `Get-ChildItem` + `Remove-Item -LiteralPath`
- **构建时文件锁**: 构建前停止 jav-manager-api/tray
- **Scraper venv 发布**: `build.ps1` 显式复制 `Scraper/`；复制前先删目标目录避免嵌套
- **npm devDependencies 被省略**: 当前 shell 存在 `NODE_ENV=production` 时，`build.ps1` 内 `npm install` 会移除 `typescript` 等 devDependencies，导致 `tsc` 找不到且脚本仍继续发布；构建前清除 `NODE_ENV` 或显式安装 devDependencies

### 前端
- **Settings 转圈**: RHF `watch()` 与 React 19 不兼容 → 用 `Controller`/`FormProvider`
- **Settings 保存失败**: 返回空 body → `Ok(new { success = true })`
- **返回位置恢复死锁**: 骨架屏无 containerRef → ResizeObserver 不触发 → ref 容器始终渲染
- **设置保存按钮不置灰**: 保存成功后 `reset(data)`
- 2026-12-19 重构修复的 lint：WatchlistPage 在 render 内定义组件 → 移到外部；MovieGrid render 期读 ref → useState 惰性初始化；ArtPlayerWrapper effect 同步 setState → 按 imdbId 派生状态；VideoPlayer 缺依赖 → useMemo/补依赖；JavSpPanel/RecruitPanel setState-in-effect → 子组件初始化或按扫描时间 key 派生。

### Remote Access / 播放器
- 原生 fetch 不带 token 导致 401 JSON 被当数组 → 统一 fetchJson
- iOS 隐私模式 localStorage 抛错 → 全部 try/catch safe wrapper
- Android Chrome 视频 code 4 → HTTP:5001 媒体端口
- iPhone `<track>` 强制 text/vtt → 后端字幕统一转 VTT
- DPlayer 无缩略图 → ArtPlayer；缩略图参数直接传雪碧图 URL+number/column/width/height
- iOS 原生字幕/HEVC 兼容 → NativeVideoPlayer（iOS）/ ArtPlayer（其余）

### 缩略图/无 NFO/筛选
- 双显卡 `-hwaccel auto` 优先 iGPU → cuda→d3d11va→auto→cpu 链
- 进度解析: `out_time_ms` 为微秒整数，改用该字段
- Android Mixed Content: ArtPlayerWrapper 用 API_BASE(HTTPS) 直连 preview-info.jpg，仅视频流走 HTTP:5001
- `HasNfo` 旧数据默认 0 误标 → `BackfillHasNfo` 按元数据特征回填
- 无 NFO 标题可读性 → 从文件名提取中日描述，否则回退番号
- 搜索接口方法不匹配/大小写敏感/单字不搜 → 对齐 POST、ToLower 折叠、长度≥1
- 播放次数排序键不一致 → 统一 `playcount`
- 筛选不刷新 → filterKey 纳入全部维度

### 旧 JavSP 桥接（阶段 P，已退役）
- JavSP 不能 in-process import（覆盖 print/解析 argv/固化 proxy）
- 代理环境变量实际是 `JAVSP_NETWORK.PROXY_SERVER`（点号），旧代码写成下划线 → 从未生效
- JavSP NFO 缺 `<year>/<release>`，只有 `<premiered>`；`move_files:true` 会搬视频；有码/无码标签写反
- 旧 `bridge.py` 的守护栏丢弃所有 `FC2-PPV-*`（`FC2-xxx` 不是 `FC2-PPV-xxx` 子串）；FC2 查询号 `FC2-xxx` 与管理器主键 `FC2-PPV-xxx` 不一致，NFO 被扫描器忽略
- 旧 rescan 用子目录结果调用 `DeleteNonExistentMoviesAsync` 会误删其余影片；新实现完全移除该路径

### 工具箱 / 内部引擎（阶段 R/S）
- **旧配置 Python 3.14 无 confz**: `JavSP:PythonPath` 指向本机 3.14，JavSP 要求 3.10–3.12；新版固定使用内置 venv，不再读取该旧设置
- **代理注入**: 新引擎不再依赖错误环境变量，而是把 `network.proxy_server` 合并进临时 `config.yml`，以 `sys.argv=['engine','-c',temp]` 让 confz 加载（必须在 import javsp.config 前设置 argv）
- **配置加载副作用**: 引擎先读自身 JSON 输入，再 chdir 到 JavSP 目录并注入 sys.path；日志 handler 直接写 JSONL 到原始 stdout，其余 print 被捕获为 log 事件
- **FC2 番号映射**: 引擎用 `get_id(videoPath)` 作为远程查询号，但 NFO 标题首 token / 文件名 / 图片名统一使用管理器 `imdbId`
- **图片文件名**: 引擎写 `{imdbId}-fanart.jpg` 与 `{imdbId}-poster.jpg`、`{imdbId}.nfo`；后端移动时连带同名字幕
- **tqdm 日志噪音**: 在引擎内 monkeypatch `tqdm.__init__` 强制 `disable=True`（`.NET` 同时设置 TQDM_DISABLE）
- **poster 修复**: `.tmp` 临时文件保存必须传 `format="JPEG"`，否则 PIL 报 `unknown file extension: .tmp` 并回退成 fanart 复制；修复后实测 MIMK-149 fanart 800×538、poster 378×538
- **图片路径失配（2026-12-26）**: 旧库 6 部（MIMK-149、SIMP-025、PIYO-241、NHDTC-270、MUKD-600、ZODY-002）磁盘为 `poster.jpg`/`fanart.jpg`，DB 仍记录 `{id}-poster.jpg`/`{id}-fanart.jpg`，`ImageController` 只查 DB 路径返回 204 导致双海报不显示；`/image/poster`、`/image/fanart` 增加目录回退查找并回写 DB 自愈。JavSP 刮削引擎仍临时写带番号图片避免同目录冲突，`ApplyResultsAsync` 落盘后统一改名为 `poster.jpg`/`fanart.jpg` 与旧库一致
- **便携 Python 运行时（2026-12-26）**: 旧 `Scraper/JavSP/.venv/pyvenv.cfg` 硬编码 `C:\Users\yongl\.pyenv\...`，换机后报 `No Python at ...`（exit 103）。改为官方 Python 3.11.9 embeddable 放 `Scraper/Runtime/python`，`python311._pth` 加入 `Lib\site-packages` 与 `import site`；`requirements-runtime.txt` 固定 40 个运行时包（剔除 cx_Freeze/pytest 等开发工具），`prepare-runtime.ps1` 用 uv 安装并自检；Runtime 约 202MB，略小于旧 .venv（221MB）。旧 `.venv` 已删除，build.ps1 自动生成/校验运行时并排除 `.venv`/`__pycache__`
- **系统浏览器动态探测（2026-12-26）**: `engine.py` 移除硬编码 `C:\Program Files`，改为注册表 App Paths（HKLM/HKCU × 64/32 视图）、PATH、环境变量标准目录发现 Chrome/Edge；本机成功探测到 Edge 并用它启动 Playwright。不随包分发 Chromium，找不到时给出安装 Chrome/Edge 的明确错误
- **自动入库**: 直接调用 `MovieService.InsertMoviesAsync(..., forceUpdate:true)` 更新/新建记录，不再全库 rescan
- **移动规则**: 仅当源视频不在落盘目录内时移动；目标路径 `落盘目录/<首位女优或 #未知女优>/[<imdbId>] <标题>`，目录名清洗非法字符并截断 80 字；已存在目标用 overwrite 覆盖
- **旧 SetState-in-Effect**: JavSpPanel 将运行/设置拆成子组件，分别在 mount 时用 props 初始化 state；RecruitPanel 的 openedCount 用 `{scannedAt,count}` 状态派生

### Git 分支事故（2026-06-23 ~ 2026-06-26）
- orphan 分支 `feature/apple-tv-style` + `git checkout -f main` 导致 `.git`/工作区丢失，最终通过 GitHub 远程分支找回（`git reset --hard 8ddd7cc` + force push）。
- 教训：禁止 orphan 分支做 feature；频繁 commit+push；禁用 `git checkout -f`；切分支前先 stash/commit。

---

## 四、当前工作区状态（2026-12-31）

- 当前分支：`main`（与 `origin/main` 同步，最新提交 `22b306e`：PR #16 移除播放进度%与自动续播已 admin squash 合并；此前 `8807df4` PR #15 记忆库同步；`3c38786` PR #13 精选 v3.1.2 纯 Bug 修复）
- 远程分支：`origin/main`（历史文档中 `origin/master` 为误写，已校正）
- 版本状态：当前暂定版本 `v3.1.2`，**未发布**（未创建 tag / GitHub Release）；GitHub Release 最新仍为 `v3.1.0`（tag 指向 `b82b7ea`；资源 `JAV_MovieManager_v2_v3.1.0.zip` 在独立临时目录全新编译，已校验不含 `Data/Logs/Certs`、`.db/.log/.pfx` 个人数据；SHA256 `0280d78be40059245b42d2201d3be4bbf81daddfca41b3938a545e5659fd68fe`）
- 分支保护：`main` 保留至少 1 个 approving review 与 CI 检查（Frontend lint+build / Backend build / Task contract）；已永久关闭 `enforce_admins`（管理员可绕过）
- PR #16 验证：`npm run lint` / `npm run build` / `dotnet build` / `build.ps1` 均通过，`publish/` 已生成并由维护者验收
- 开放任务：**Issue #10 OPEN**（v3.3.0 网页一键自动检修与修复，任务契约已建；PR #11 已关闭未合并，仅精选纯 Bug 修复进 PR #13）
- 分支残留（均已 squash 合并，可安全删除）：本地 `chore/cleanup-root-reports`、`docs/memory-bank-v3.1.1`、`feat/favorite-filter-and-delete`；远程 `origin/docs/memory-bank-v3.1.2`、`origin/fix/remove-playback-progress-resume`（PR #16 合并后可能仍残留）
- 刮削器已改用 `Scraper/Runtime` 便携 Python 运行时（构建生成，不入库）；旧 `Scraper/JavSP/.venv` 已废弃删除，不再依赖本机 Python 路径
- 播放次数/最近观看/时长/观影片单/统计均保留；`Movie.Progress` DB 列保留但不再读写（无迁移）
- 注意：重启托盘程序前需执行 `build.ps1` 更新 `publish/`；`dotnet build` / `npm run build` 只更新开发产物

---

## 五、变更记录

| 日期 | 变更 |
|---|---|
| 2026-05-25 | 从原 progress.md + debug-records.md + plans.md 精简合并创建 |
| 2026-05-25 | 阶段 J 完成 |
| 2026-06-26 | Git 分支事故复盘 |
| 2026-12-19 | 记忆库与代码同步：阶段 K~P |
| 2026-12-19 | 阶段 Q：去冗余重构 + 拆分大文件 + lint 清零（-12% LOC） |
| 2026-12-19 | 阶段 R：工具箱（NewMovie 关注更新 + 内部引擎 JavSP 运行/设置/日志） |
| 2026-12-19 | 阶段 S：扫描/落盘目录语义、自动移动入库、poster 裁剪修复；记忆库同步至当前代码 |
| 2026-12-19 | 阶段 T：顶栏搜索修复；数据备份导出/导入（设置页）；README 双语同步当前功能与开发说明 |
| 2026-12-19 | 阶段 U：全新编译发布 v3.0.0（GitHub Release，排除个人数据）；`refactor/grand-rewrite` 合并至主线 `main`/`origin/master` |
| 2026-12-26 | 修复部分影片图片路径失配导致双海报不显示；JavSP 落盘图片统一命名 `poster.jpg`/`fanart.jpg` |
| 2026-12-26 | 刮削器改为便携 Python 运行时（`Scraper/Runtime` + `prepare-runtime.ps1` + `requirements-runtime.txt`）；NewMovie 浏览器动态探测系统 Chrome/Edge；build.ps1 集成运行时生成 |
| 2026-12-26 | 发布 v3.1.0（GitHub Release，全新编译发布包，排除个人数据） |
| 2026-12-27 | 阶段 V：Issue #6 收藏筛选一键开关 + 详情页回收站删除（关联文件/共享目录安全）；验证 lint/build/dotnet build 与临时片库集成测试 |
| 2026-12-27 | PR #7 合并至 main（squash `3d148ea`）；当前暂定版本 `v3.1.1`（不发布，最新 Release 仍为 `v3.1.0`）；已执行 `build.ps1` 发布 `publish/` 并通过维护者测试；记忆库同步 |
| 2026-12-27 | PR #13 已 squash 合并至 main（`3c38786`）：从协作者 PR #11 精选 v3.1.2 纯 Bug 修复（扫描容错/防误删、续播进度、Preview 后台释放、演员作品数、播放器 404 区分、图片与路径处理、脚本兼容等；致谢 @tonyfvc2），**不纳入**自动检修/自愈功能与降门槛自动入库规则；原 PR #11 保持关闭未合并；`publish/` 构建并由维护者测试通过；暂定版本 `v3.1.2`（不发布，最新 Release 仍为 `v3.1.0`）；记忆库同步、session 收尾 |
| 2026-12-31 | 记忆库同步：最新提交校正为 `8807df4`（PR #15）；登记开放任务 Issue #10（v3.3.0 自动检修，PR #11 关闭未合并）；记录已合并可清理的本地/远程分支残留；无代码变更 |
| 2026-12-31 | 移除 PR #13 引入的播放进度%记录与自动续播（方案A）：后端不再读写 `Movie.Progress`、`MovieViewModel` 去掉 `progress`；前端去掉续播弹窗、进度条、详情页观看进度%与 onTimeUpdate 上报；**保留** 播放次数/最近观看/时长累计/观影片单/统计；DB 列保留不迁移；lint/build/dotnet build/`build.ps1` 均通过并由维护者验收 |
| 2026-12-31 | PR #16 已 admin squash 合并至 main（`22b306e`）；本地已切回 `main` 并 fast-forward；无新增待解决项，session 收尾 |
