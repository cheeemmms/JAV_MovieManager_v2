# 技术栈

---

## 前端（`jav-manager-web/`）

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | React | 19.2.x | 核心框架 |
| 语言 | TypeScript | ~6.0 | 类型安全 |
| 构建 | Vite | 8.x | 构建工具（产物输出到 `jav-manager-api/wwwroot`） |
| 样式 | Tailwind CSS | 4.2.x | 原子化 CSS（`@tailwindcss/vite` 插件） |
| UI 组件 | shadcn/ui + Radix UI | latest | Button/Card/Dialog/Slider/Checkbox/Command/DropdownMenu/Input/Separator 等（已精简） |
| 动画 | Framer Motion | 12.x | 页面过渡、卡片悬停、播放器动画 |
| 播放器 | ArtPlayer | 5.4.x | 桌面端播放 + 缩略图预览 |
| 播放器（iOS） | 原生 `<video>` | 内置 | iOS/iPadOS 系统播放器（AirPlay/PiP/HEVC） |
| 图表 | Recharts | 3.8.x | 柱状图、折线图 |
| 数据请求 | TanStack Query | 5.x | API 缓存/自动刷新/轮询 |
| 状态管理 | Zustand | 5.x | filterStore / themeStore / playerStore / shuffleStore |
| 表单验证 | React Hook Form + Zod | 7.75.x / 4.4.x | 设置/工具箱表单 |
| Toast | sonner | 2.x | 操作反馈通知 |
| 虚拟滚动 | react-virtuoso | 4.x | 影片网格虚拟列表 |
| 图片占位 | blurhash + react-blurhash | 2.x / 0.3.x | 封面加载前模糊占位 |
| 图片放大 | medium-zoom | 1.1.x | 海报点击放大 |
| 搜索定位 | cmdk | 1.1.x | 搜索命令面板 |
| 路由 | react-router-dom | 7.x | 页面路由 |
| 表格导出 | xlsx | 0.18.x | 观影片单导出 `.xlsx` |
| 卡片效果 | react-parallax-tilt | 1.7.x | 影片卡片倾斜效果 |
| 图标 | lucide-react | 1.14.x | 图标 |

> 2026-12-19 清理了未使用依赖（vaul、未用 Radix 包、date-fns、use-debounce 等）；UI 组件采用 React 19 函数组件，不再使用 forwardRef 包装。

---

## 后端（`jav-manager-api/`）

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | ASP.NET Core Web API | .NET 9.0 | RESTful API（win-x64 self-contained） |
| ORM | Entity Framework Core | 9.x | 数据访问 |
| 数据库 | SQLite | 3.x | 本地数据库文件（`Data/jav-manager.db`） |
| 日志 | Serilog + Sinks.File | 9.x / 6.x | 结构化日志（`Logs/jav-manager-.log`） |
| HTML 解析 | HtmlAgilityPack | 1.11.x | `ScrapeService` 爬取演员信息（minnano-av.com） |
| 视频流 | FileStreamResult | 内置 | Range 请求（206 Partial Content） |
| 缩略图 | FFmpeg + FFprobe | 外部依赖 | 雪碧图 + VTT + 首帧封面生成（可选） |
| XML | System.Xml | 内置 | NFO 解析与写入 |
| 字幕编码 | Ude.NetStandard | 1.2.0 | 字幕编码检测，统一转 WebVTT |
| JSON | System.Text.Json | 内置 | API 序列化 / 引擎输入 |
| OpenAPI | Microsoft.AspNetCore.OpenApi | 9.0.x | 仅开发环境 |

### 内部 Python 引擎（NewMovie + JavSP）

| 项目 | 说明 |
|---|---|
| 引擎入口 | `jav-manager-api/Scraper/Engine/engine.py`（子进程，JSONL 事件输出） |
| 能力 | `newmovie_scan`：Playwright 抓 JavBus 女优新作；`javsp_scan`：JavSP 多站点元数据/图片/NFO |
| JavSP 源码 | `jav-manager-api/Scraper/JavSP/`（vendored，含 `config.yml`、`data/`、`image/`）；旧 `bridge.py` 已弃用无引用 |
| Python 运行时 | `Scraper/Runtime/python`（官方 Python 3.11.9 embeddable，便携可随目录移动；由 `Scraper/prepare-runtime.ps1` 用 uv 按 `requirements-runtime.txt` 安装，gitignore，build.ps1 打包时生成/复制） |
| 额外 Python 依赖 | `playwright`、`beautifulsoup4`、`arrow` 等共 40 个运行时包（见 `Scraper/requirements-runtime.txt`，不含 cx_Freeze/pytest 等开发工具） |
| 浏览器依赖 | NewMovie 动态探测系统 Chrome/Edge（注册表 App Paths + PATH + `PROGRAMFILES`/`LOCALAPPDATA` 标准目录），不随包分发 Chromium；找不到时提示安装 Chrome/Edge |
| 代理 | 合并进临时 JavSP YAML（`network.proxy_server`）并通过 `-c` 传给 JavSP；同时兼容正确环境变量 `JAVSP_NETWORK.PROXY_SERVER` |
| 许可 | GPL-3.0 + Anti-996，随仓库保留声明 |

---

## 桌面壳（`jav-manager-tray/`）

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | WPF + WinForms NotifyIcon | .NET 9 (`net9.0-windows`, win-x64, self-contained) | 系统托盘应用 |
| 功能 | 启动/健康检查/关闭 Kestrel API → 托盘图标 → 打开浏览器 | | 无窗口运行 |

---

## 构建与发布

| 项目 | 说明 |
|---|---|
| 构建脚本 | `build.ps1`：前端 `npm run build` → 调用 `Scraper/prepare-runtime.ps1` 生成便携运行时 → API `dotnet publish` 到 `publish/api`（保留 `Data`/`Logs`/`Certs`）→ 复制 `Scraper/`（含 `Engine/`、`JavSP/`、`Runtime/`，排除旧 `.venv`）→ 发布托盘到 `publish/` |
| 更新脚本 | `update.ps1` 随发布产物复制到 `publish/` |
| 运行入口 | `publish/jav-manager-tray.exe` |
| 分支 | 主线 `main`（已推送 `origin/main`）；`refactor/grand-rewrite` 已合并入主线；当前暂定版本 `v3.1.1`（未发布）；GitHub Release 最新为 `v3.1.0` |
