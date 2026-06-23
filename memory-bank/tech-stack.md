# 技术栈

---

## 前端

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | React | 19.x | 核心框架 |
| 语言 | TypeScript | 5.x | 类型安全 |
| 构建 | Vite | 5.x | 构建工具 |
| 样式 | Tailwind CSS | v4 | 原子化CSS（@tailwindcss/vite 插件） |
| UI组件 | shadcn/ui | latest | Button/Card/Dialog/Drawer/Slider/Checkbox/Command/Toggle 等 |
| 动画 | Framer Motion | 11.x | 页面过渡、卡片悬停、播放器动画 |
| 播放器 | ArtPlayer | 5.4.x | 浏览器内播放 + 缩略图预览 + 移动端手势 |
| 图表 | Recharts | 2.x | 柱状图、折线图 |
| 数据请求 | TanStack Query | 5.x | API 缓存/自动刷新 |
| 状态管理 | Zustand | 4.x | filterStore / themeStore / playerStore |
| 表单验证 | React Hook Form + Zod | 7.x / 3.x | 设置表单 |
| Toast | sonner | latest | 操作反馈通知 |
| 虚拟滚动 | react-virtuoso | latest | 影片网格虚拟列表 |
| 图片占位 | blurhash + react-blurhash | latest | 封面加载前模糊占位 |
| 图片放大 | medium-zoom | latest | 海报点击放大 |
| 搜索定位 | cmdk | latest | 演员/影片搜索 |
| 防抖 | use-debounce | latest | 搜索输入防抖 |
| 时间 | date-fns | 3.x | 仪表盘时间计算 |
| 路由 | react-router-dom | 6.x | 页面路由 |

## 后端

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | ASP.NET Core Web API | .NET 9.0 | RESTful API |
| ORM | Entity Framework Core | 9.x | 数据访问 |
| 数据库 | SQLite | 3.x | 本地数据库文件 |
| 日志 | Serilog | latest | 结构化日志 |
| 视频流 | FileStreamResult | 内置 | Range 请求（206 Partial Content） |
| 缩略图 | FFmpeg + FFprobe | 外部依赖 | 雪碧图 + VTT 生成（可选，未安装时静默跳过） |
| XML | System.Xml.Linq | 内置 | NFO 文件解析 |
| 字幕编码 | Ude.NetStandard | latest | 自动检测字幕文件编码 |

## 桌面壳

| 类别 | 选型 | 版本 | 用途 |
|---|---|---|---|
| 框架 | WPF | .NET 9 | 系统托盘应用 |
| 功能 | 启动 Kestrel → 打开浏览器 | | 无窗口运行 |
