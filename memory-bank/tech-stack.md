# 技术栈

---

## 前端（`jav-manager-web/`）

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | React | 19.2.x | 核心框架 |
| 语言 | TypeScript | ~6.0 | 类型安全 |
| 构建 | Vite | 8.x | 构建工具（产物输出到 `jav-manager-api/wwwroot`） |
| 样式 | Tailwind CSS | 4.2.x | 原子化 CSS（`@tailwindcss/vite` 插件） |
| UI 组件 | shadcn/ui + Radix UI | latest | Button/Card/Dialog/Drawer/Slider/Checkbox/Command/Toggle/DropdownMenu/NavigationMenu 等 |
| 动画 | Framer Motion | 12.x | 页面过渡、卡片悬停、播放器动画 |
| 播放器 | ArtPlayer | 5.4.x | 桌面端浏览器内播放 + 缩略图预览 + 移动端手势 |
| 播放器（iOS） | 原生 `<video>` | 内置 | iOS/iPadOS 使用系统播放器（原生控件/AirPlay/PiP/HEVC） |
| 图表 | Recharts | 3.8.x | 柱状图、折线图 |
| 数据请求 | TanStack Query | 5.x | API 缓存/自动刷新 |
| 状态管理 | Zustand | 5.x | filterStore / themeStore / playerStore / shuffleStore |
| 表单验证 | React Hook Form + Zod | 7.75.x / 4.4.x | 设置表单 |
| Toast | sonner | 2.x | 操作反馈通知 |
| 虚拟滚动 | react-virtuoso | 4.x | 影片网格虚拟列表 |
| 图片占位 | blurhash + react-blurhash | 2.x / 0.3.x | 封面加载前模糊占位 |
| 图片放大 | medium-zoom | 1.1.x | 海报点击放大 |
| 搜索定位 | cmdk | 1.1.x | 演员/影片搜索命令面板 |
| 防抖 | use-debounce | 10.x | 搜索输入防抖 |
| 时间 | date-fns | 4.x | 仪表盘时间计算 |
| 路由 | react-router-dom | 7.x | 页面路由 |
| 表格导出 | xlsx | 0.18.x | 观影片单导出 `.xlsx` |
| 卡片效果 | react-parallax-tilt | 1.7.x | 影片卡片倾斜效果 |
| 抽屉 | vaul | 1.1.x | 移动端抽屉 |
| 图标 | lucide-react | 1.14.x | 图标 |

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
| 缩略图 | FFmpeg + FFprobe | 外部依赖 | 雪碧图 + VTT + 首帧封面生成（可选，未安装时静默跳过） |
| XML | System.Xml | 内置 | NFO 文件解析 |
| 字幕编码 | Ude.NetStandard | 1.2.0 | 自动检测字幕文件编码，统一转 WebVTT |
| JSON | System.Text.Json | 内置 | API 序列化 / bridge 结果解析 |
| OpenAPI | Microsoft.AspNetCore.OpenApi | 9.0.x | 仅开发环境 |

### JavSP 刮削器（vendored）

| 项目 | 说明 |
|---|---|
| 位置 | `jav-manager-api/Scraper/JavSP/`（含源码、`data/`、`image/`、`config.yml`、`bridge.py`） |
| 运行时 | 自带 Python 3.11 venv（`Scraper/JavSP/.venv`，JavSP 要求 Python 3.10–3.12） |
| 调用方式 | 仅以独立子进程运行 `bridge.py`，绝不在 .NET 进程内 import |
| 代理 | 环境变量 `JAVSP_NETWORK_PROXY_SERVER`；`bridge.py` 在导入 JavSP 前写入 |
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
| 构建脚本 | `build.ps1`：前端 `npm run build` → API `dotnet publish` 到 `publish/api`（保留 `Data`/`Logs`/`Certs`）→ 复制 `Scraper/`（含 venv）到 `publish/api/Scraper` → 发布托盘到 `publish/` |
| 更新脚本 | `update.ps1` 随发布产物复制到 `publish/` |
| 运行入口 | `publish/jav-manager-tray.exe` |
