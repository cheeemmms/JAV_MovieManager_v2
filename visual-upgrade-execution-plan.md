# JAV MovieManager v2 — 前端视觉升级执行计划

> 设计约束：Apple Design Library (dl_builtin_apple)
> 编制日期：2026-06-26
> 预估总工时：4-5 天
> 本文档为可逐步落实的执行计划，每一步均包含精确的文件路径、行号和代码变更

---

## 执行总览

| 阶段 | 任务 | 涉及文件数 | 预估工时 | 依赖 |
|------|------|-----------|---------|------|
| V1 | 主题基础设施 | 8 | 1 天 | 无 |
| V2 | 页面视觉改造 | 15 | 2-3 天 | V1 |
| V3 | 动效统一 | 3 | 0.5 天 | V1 |
| V4 | 硬编码颜色清理 | 8 | 0.5 天 | V1 |

**执行顺序**：V1 → V2 → V3 → V4（严格线性，V2/V3/V4 均依赖 V1 的 token 基础）

---

## V1 — 主题基础设施（1 天）

### V1.1 替换 `index.css` 全部 CSS 变量

**文件**：`jav-manager-web/src/index.css`

**操作**：完整替换 `:root` 和 `.dark` 块，以及 `@layer base` 块

**替换后的完整文件**：

```css
@import "tailwindcss";

@theme inline {
  --radius-sm: calc(var(--radius) - 6px);
  --radius-md: calc(var(--radius) - 4px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --font-sans: "DM Sans", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", monospace;
}

:root {
  --radius: 1rem;
  --spacing: 0.24rem;

  /* Brand — Apple Blue 10 级 */
  --brand-50: #e8f2ff;
  --brand-100: #cfe5ff;
  --brand-200: #9fcbff;
  --brand-300: #66abff;
  --brand-400: #2e8dff;
  --brand-500: #007aff;
  --brand-600: #0064d6;
  --brand-700: #004fad;
  --brand-800: #003b82;
  --brand-900: #00275a;

  /* Background 10 级 */
  --background-50: #ffffff;
  --background-100: #f7f7fa;
  --background-200: #f2f2f7;
  --background-300: #e5e5ea;
  --background-400: #d1d1d6;
  --background-500: #aeaeb2;
  --background-600: #8e8e93;
  --background-700: #3a3a3c;
  --background-800: #1c1c1e;
  --background-900: #000000;

  /* Text 10 级 */
  --text-50: #f5f5f7;
  --text-100: #e3e3e8;
  --text-200: #c7c7cc;
  --text-300: #aeaeb2;
  --text-400: #8e8e93;
  --text-500: #6e6e73;
  --text-600: #48484a;
  --text-700: #3c3c43;
  --text-800: #1d1d1f;
  --text-900: #000000;

  /* State colors */
  --state-success: #34c759;
  --state-error: #ff3b30;

  /* Shadows 8 级 */
  --shadow-2xs: 0 1px 2px -1px rgba(0, 0, 0, 0.04);
  --shadow-xs: 0 1px 2px 0 rgba(0, 0, 0, 0.04);
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05), 0 1px 3px -1px rgba(0, 0, 0, 0.05);
  --shadow: 0 2px 4px -1px rgba(0, 0, 0, 0.06), 0 1px 2px -1px rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 8px -2px rgba(0, 0, 0, 0.06), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
  --shadow-lg: 0 8px 24px -8px rgba(0, 0, 0, 0.08), 0 4px 8px -4px rgba(0, 0, 0, 0.05);
  --shadow-xl: 0 16px 40px -10px rgba(0, 0, 0, 0.10), 0 8px 16px -8px rgba(0, 0, 0, 0.06);
  --shadow-2xl: 0 24px 64px -12px rgba(0, 0, 0, 0.12);

  /* Semantic tokens — Light */
  --background: var(--background-50);
  --foreground: var(--text-800);
  --card: var(--background-50);
  --card-foreground: var(--text-800);
  --popover: var(--background-50);
  --popover-foreground: var(--text-800);
  --primary: var(--brand-500);
  --primary-foreground: var(--background-50);
  --secondary: var(--background-200);
  --secondary-foreground: var(--text-800);
  --muted: var(--background-200);
  --muted-foreground: var(--text-400);
  --accent: var(--background-100);
  --accent-foreground: var(--text-800);
  --destructive: var(--state-error);
  --destructive-foreground: var(--background-50);
  --border: var(--background-300);
  --input: var(--background-300);
  --ring: var(--brand-500);
  --chart-1: #34c759;
  --chart-2: #007aff;
  --chart-3: #ff9500;
  --chart-4: #af52de;
  --chart-5: #ff375f;
  --sidebar: var(--background-200);
  --sidebar-foreground: var(--text-800);
  --sidebar-primary: var(--brand-500);
  --sidebar-primary-foreground: var(--background-50);
  --sidebar-accent: var(--background-100);
  --sidebar-accent-foreground: var(--text-800);
  --sidebar-border: var(--background-300);
  --sidebar-ring: var(--brand-500);
}

.dark {
  --background: var(--background-900);
  --foreground: var(--text-50);
  --card: var(--background-800);
  --card-foreground: var(--text-50);
  --popover: var(--background-800);
  --popover-foreground: var(--text-50);
  --primary: var(--brand-400);
  --primary-foreground: var(--background-50);
  --secondary: var(--background-700);
  --secondary-foreground: var(--text-50);
  --muted: var(--background-700);
  --muted-foreground: var(--text-400);
  --accent: var(--background-700);
  --accent-foreground: var(--text-50);
  --destructive: #ff453a;
  --destructive-foreground: var(--background-50);
  --border: var(--background-700);
  --input: var(--background-700);
  --ring: var(--brand-400);
  --chart-1: #30d158;
  --chart-2: #0a84ff;
  --chart-3: #ff9f0a;
  --chart-4: #bf5af2;
  --chart-5: #ff375f;
  --sidebar: var(--background-800);
  --sidebar-foreground: var(--text-50);
  --sidebar-primary: var(--brand-400);
  --sidebar-primary-foreground: var(--background-50);
  --sidebar-accent: var(--background-700);
  --sidebar-accent-foreground: var(--text-50);
  --sidebar-border: var(--background-700);
  --sidebar-ring: var(--brand-400);
}

@layer base {
  * {
    @apply border-border;
  }
  html, body, #root {
    overscroll-behavior: none;
  }
  body {
    @apply bg-background text-foreground;
    font-family: var(--font-sans);
  }
  /* Apple-style 全局 transition */
  a, button, input, [role="button"], [role="tab"], [role="option"] {
    transition-property: color, background-color, border-color, box-shadow, transform, opacity;
    transition-duration: 180ms;
    transition-timing-function: ease;
  }
  /* Utility classes */
  .text-eyebrow {
    color: var(--muted-foreground);
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-weight: 600;
  }
  .shadow-card {
    box-shadow: var(--shadow-md);
  }
  .shadow-card-hover {
    box-shadow: var(--shadow-lg);
  }
}
```

### V1.2 添加 Google Fonts 到 `index.html`

**文件**：`jav-manager-web/index.html`

**变更**：在 `<head>` 中 `<meta name="viewport">` 后添加两行

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

### V1.3 更新 `button.tsx`

**文件**：`jav-manager-web/src/components/ui/button.tsx`

**变更 1**：第 8 行 `cva` 第一个参数，`rounded-md` → `rounded-full`

```
- "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors ..."
+ "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors ..."
```

**变更 2**：第 25 行 `sm` size，移除 `rounded-md`（已由全局 rounded-full 覆盖，但为清晰保留）

```
- sm: "h-8 rounded-md px-3 text-xs",
+ sm: "h-8 px-3 text-xs",
```

**变更 3**：第 26 行 `lg` size，移除 `rounded-md`，增大高度

```
- lg: "h-10 rounded-md px-8",
+ lg: "h-11 px-8",
```

### V1.4 更新 `input.tsx`

**文件**：`jav-manager-web/src/components/ui/input.tsx`

**变更**：第 11 行，`rounded-md` → `rounded-full`，`h-9` → `h-[44px]`

```
- "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm ..."
+ "flex h-[44px] w-full rounded-full border border-input bg-transparent px-4 py-1 text-sm shadow-sm ..."
```

### V1.5 更新 `card.tsx`

**文件**：`jav-manager-web/src/components/ui/card.tsx`

**变更**：第 12 行，`rounded-xl` → `rounded-[var(--radius)]`，`shadow` → `shadow-md`

```
- "rounded-xl border bg-card text-card-foreground shadow",
+ "rounded-[var(--radius)] border bg-card text-card-foreground shadow-md",
```

### V1.6 更新 `dialog.tsx`

**文件**：`jav-manager-web/src/components/ui/dialog.tsx`

**变更**：第 36 行，`sm:rounded-lg` → `sm:rounded-[var(--radius)]`

```
- "... sm:rounded-lg",
+ "... sm:rounded-[var(--radius)]",
```

### V1.7 更新 `slider.tsx`

**文件**：`jav-manager-web/src/components/ui/slider.tsx`

**变更**：第 20 行 Track，`bg-primary/20` 不变（已跟随 token）。Thumb 第 26 行，保持不变（已使用 `bg-background` 和 `border-primary/50`）。

**无需修改** — slider 已使用语义 token，V1.1 token 替换后自动生效。

### V1.8 更新 `checkbox.tsx`

**文件**：`jav-manager-web/src/components/ui/checkbox.tsx`

**无需修改** — checkbox 已使用 `bg-primary`/`border-primary`，V1.1 token 替换后自动生效。

### V1.9 验证

V1 完成后启动 dev server，确认以下自动变更已生效：
- 所有 primary 按钮颜色从黑色变为 Apple Blue
- 所有卡片圆角从 12px 变为 16px
- 深色模式下 primary 从白色变为蓝色
- 图表颜色跟随新 chart tokens

---

## V2 — 页面视觉改造（2-3 天）

### V2.1 Navbar

**文件**：`jav-manager-web/src/components/layout/Navbar.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 46 | `sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60` | `sticky top-0 z-40 border-b bg-[var(--sidebar)] backdrop-blur-xl` |
| 47 | `flex h-14 items-center px-4` | `flex h-[44px] items-center px-4` |
| 50-53 | `mr-6 font-bold text-lg shrink-0` + `JAV Manager` | `mr-6 shrink-0 text-eyebrow` + `JAV MANAGER` |
| 97 | `h-8 md:w-[200px] justify-start gap-2 text-muted-foreground` | `h-[44px] md:w-[200px] justify-start gap-2 text-muted-foreground` |
| 102 | `<kbd className="hidden md:inline ml-auto rounded border bg-muted px-1.5 text-xs">` | `<kbd className="hidden md:inline ml-auto rounded-full border bg-muted px-1.5 text-xs">` |
| 104 | `className="h-8 w-8"` (Shuffle) | `className="h-[44px] w-[44px]"` |
| 107 | `className="h-8 w-8"` (Filters) | `className="h-[44px] w-[44px]"` |
| 112 | `className="h-8 w-8"` (Theme) | `className="h-[44px] w-[44px]"` |
| 72 | `className="h-8 w-8"` (Mobile menu) | `className="h-[44px] w-[44px]"` |

### V2.2 MovieCard

**文件**：`jav-manager-web/src/components/movies/MovieCard.tsx`

**核心变更**：移除 Tilt 组件，移除 stagger 动画，移除双 DOM 悬浮，改为 CSS-only hover。

**完整替换为**：

```tsx
import { useNavigate } from "react-router-dom"
import { Heart, Star } from "lucide-react"
import { BlurhashImage } from "./BlurhashImage"
import { getMediaUrl } from "@/services/api"
import type { MovieViewModel } from "@/types/movie"

interface MovieCardProps {
  movie: MovieViewModel
  index?: number
}

export function MovieCard({ movie }: MovieCardProps) {
  const navigate = useNavigate()

  const posterUrl = movie.posterFileLocation
    ? getMediaUrl(`/image/poster/${movie.imdbId}`)
    : ""

  const handleClick = () => {
    navigate(`/movie/${movie.imdbId}`)
  }

  return (
    <div
      className="group relative z-0 cursor-pointer overflow-hidden rounded-[var(--radius)] transition-transform duration-180 ease-out hover:-translate-y-0.5 hover:shadow-lg"
      onClick={handleClick}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius)] bg-muted">
        <BlurhashImage
          src={posterUrl}
          alt={movie.title}
          className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
          zoomable={false}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent
          opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        {movie.progress > 0 && movie.progress < 100 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${movie.progress}%` }}
            />
          </div>
        )}

        {movie.favorite && (
          <div className="absolute top-2 right-2">
            <Heart className="h-5 w-5 fill-destructive text-destructive drop-shadow" />
          </div>
        )}

        <div className="absolute bottom-0 left-0 right-0 p-3
          translate-y-full group-hover:translate-y-0 transition-transform duration-200">
          <p className="text-sm font-medium text-white line-clamp-2">
            {movie.title}
          </p>
          <div className="mt-1 flex items-center gap-2 text-xs text-white/70">
            <span>{movie.imdbId}</span>
            {movie.year > 0 && <span>· {movie.year}</span>}
            {movie.rating > 0 && (
              <span className="flex items-center gap-0.5">
                <Star className="h-3 w-3 fill-[#ff9500] text-[#ff9500]" />
                {movie.rating.toFixed(1)}
              </span>
            )}
          </div>
          {movie.actors.length > 0 && (
            <p className="mt-1 text-xs text-white/50 line-clamp-1">
              {movie.actors.slice(0, 3).join(", ")}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
```

**关键差异**：
- 删除了 `useState/useRef/useEffect/useCallback`（从 297 行降至 65 行）
- 删除了 `framer-motion` 和 `react-parallax-tilt` 导入
- 删除了 `isHovered`/`scrollY`/`isScrolling` 状态和所有相关逻辑
- 删除了 fixed 定位的 duplicate DOM
- 删除了 stagger `index * 0.05` 动画
- 用纯 CSS `group-hover:scale-[1.02]` 和 `hover:-translate-y-0.5 hover:shadow-lg` 替代
- 收藏心形颜色从 `fill-red-500 text-red-500` → `fill-destructive text-destructive`
- 星星颜色从 `fill-yellow-400 text-yellow-400` → `fill-[#ff9500] text-[#ff9500]`（Apple Orange）
- 圆角从 `rounded-lg` → `rounded-[var(--radius)]`

### V2.3 MovieGrid

**文件**：`jav-manager-web/src/components/movies/MovieGrid.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 154 | `max-w-[1920px] mx-auto px-4 py-4` | `max-w-[1920px] mx-auto px-4 py-4` (不变) |
| 156 | `gap-4` (两处) | `gap-3` |
| 158 | `rounded-lg bg-muted` (骨架屏) | `rounded-[var(--radius)] bg-muted` |
| 196 | `className="grid gap-4 pb-4"` | `className="grid gap-3 pb-4"` |

### V2.4 MovieDetail

**文件**：`jav-manager-web/src/components/movies/MovieDetail.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 101-106 | Back 按钮 `inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6` + `Back to Library` | `inline-flex items-center gap-1.5 text-eyebrow mb-6 hover:text-foreground transition-colors` + `<ArrowLeft className="h-3.5 w-3.5" /> Back` |
| 117 | `aspect-[2/3] rounded-lg shadow-[...]` (海报) | `aspect-[2/3] rounded-[var(--radius)] shadow-lg` |
| 120 | `<Button className="w-full" size="lg" onClick={handlePlay}>` | `<Button className="w-full rounded-full" size="lg" onClick={handlePlay}>` |
| 133-134 | `fill-red-500 text-red-500` | `fill-destructive text-destructive` |
| 177-178 | `text-yellow-500` + `fill-yellow-500` | `text-[#ff9500]` + `fill-[#ff9500]` |
| 92 | `blur-sm` (背景 fanart) | `blur-[40px] saturate-[1.2]` |
| 276 | `rounded-md border` (Actor 标签) | `rounded-full border` |
| 295 | `rounded-md bg-accent/50` (Genre 标签) | `rounded-full bg-accent/50` |
| 315 | `rounded-md bg-accent/50` (Tag 标签) | `rounded-full bg-accent/50` |
| 269,289,308 | `text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-2` | `text-eyebrow mb-2` |

### V2.5 VideoPlayer

**文件**：`jav-manager-web/src/components/player/VideoPlayer.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 393 | `fill-red-500 text-red-500` | `fill-destructive text-destructive` |
| 400 | `mb-2 text-sm font-semibold text-white/60` | `mb-2 text-eyebrow` (但保留 text-white/60 颜色覆盖) |
| 328 | `rounded-lg border bg-card p-6 max-w-sm` (Resume dialog) | `rounded-[var(--radius)] border bg-card p-6 max-w-sm` |
| 332 | `rounded-md border` (Start Over) | `rounded-full border` |
| 333 | `rounded-md bg-primary` (Resume) | `rounded-full bg-primary` |
| 279 | `rounded-md bg-white/10` (Go Back) | `rounded-full bg-white/10` |

### V2.6 ActorGrid

**文件**：`jav-manager-web/src/components/actors/ActorGrid.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 40 | `rounded-lg border bg-card p-4 ... shadow-sm hover:shadow-md transition-shadow` | `rounded-[var(--radius)] border bg-card p-4 ... shadow-md hover:shadow-lg transition-all duration-180 hover:-translate-y-0.5` |
| 65 | `text-yellow-500 font-medium` (评分) | `text-[var(--brand-500)] font-medium` |
| 139 | `rounded-lg border bg-card p-4 ... shadow-sm hover:shadow-md transition-shadow` | `rounded-[var(--radius)] border bg-card p-4 ... shadow-md hover:shadow-lg transition-all duration-180 hover:-translate-y-0.5` |
| 172-173 | `text-yellow-500 font-medium` (评分) | `text-[var(--brand-500)] font-medium` |

### V2.7 ActorDetail

**文件**：`jav-manager-web/src/components/actors/ActorDetail.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 115-121 | Back 按钮 `text-sm text-muted-foreground` + `Back` | `text-eyebrow` + `<ArrowLeft className="h-3.5 w-3.5" /> Back` |
| 128 | `rounded-lg ... shadow-md` (头像) | `rounded-[var(--radius)] ... shadow-md` (保持) |
| 177-178 | `text-lg font-bold text-yellow-500` (评分数字) | `text-lg font-bold text-[var(--brand-500)]` |
| 183-184 | `text-lg font-bold text-yellow-500` (平均分) | `text-lg font-bold text-[var(--brand-500)]` |
| 215 | `text-yellow-500` (Star 图标) | `text-[var(--brand-500)]` |
| 221 | `text-red-500` (Heart 图标) | `text-destructive` |
| 280 | `gap-4` (影片网格) | `gap-3` |

### V2.8 Dashboard — StatCards

**文件**：`jav-manager-web/src/components/dashboard/StatCards.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 49 | `color: "text-blue-400"` | `color: "text-[var(--brand-500)]"` |
| 50 | `bg: "bg-blue-500/10"` | `bg: "bg-[var(--brand-50)]"` |
| 56 | `color: "text-green-400"` | `color: "text-[var(--state-success)]"` |
| 57 | `bg: "bg-green-500/10"` | `bg: "bg-[var(--state-success)]/10"` |
| 62 | `color: "text-purple-400"` | `color: "text-[var(--chart-4)]"` |
| 63 | `bg: "bg-purple-500/10"` | `bg: "bg-[var(--chart-4)]/10"` |
| 68 | `color: "text-yellow-400"` | `color: "text-[#ff9500]"` |
| 69 | `bg: "bg-yellow-500/10"` | `bg: "bg-[#ff9500]/10"` |
| 82 | `rounded-xl border ... shadow-sm` | `rounded-[var(--radius)] border ... shadow-md` |

### V2.9 Dashboard — TopChart

**文件**：`jav-manager-web/src/components/dashboard/TopChart.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 29 | `movies: "#f472b6"` | `movies: "var(--chart-5)"` |
| 30 | `actors: "#60a5fa"` | `actors: "var(--chart-2)"` |
| 31 | `genres: "#34d399"` | `genres: "var(--chart-1)"` |
| 32 | `studios: "#a78bfa"` | `studios: "var(--chart-4)"` |
| 38 | `rounded-xl ... shadow-sm` | `rounded-[var(--radius)] ... shadow-md` |
| 71-75 | `backgroundColor: "hsl(var(--card))"` + `borderRadius: "8px"` | `backgroundColor: "var(--card)"` + `borderRadius: "999px"` |
| 78 | `radius={[0, 4, 4, 0]}` (bar) | `radius={[0, 8, 8, 0]}` |

### V2.10 Dashboard — TrendChart

**文件**：`jav-manager-web/src/components/dashboard/TrendChart.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 11/22 | `rounded-xl ... shadow-sm` | `rounded-[var(--radius)] ... shadow-md` |
| 39-43 | Tooltip contentStyle | `backgroundColor: "var(--card)"` + `border: "1px solid var(--border)"` + `borderRadius: "999px"` |
| 49 | `stroke="#60a5fa"` | `stroke="var(--chart-2)"` |
| 52 | `fill: "#60a5fa"` | `fill: "var(--chart-2)"` |

### V2.11 Dashboard — Heatmap

**文件**：`jav-manager-web/src/components/dashboard/Heatmap.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 82/93 | `rounded-xl ... shadow-sm` | `rounded-[var(--radius)] ... shadow-md` |
| 18-21 | `bg-emerald-400/25` 等 4 级颜色 | 保留（绿色更符合热力图惯例，不改 brand 蓝色） |

### V2.12 Dashboard 主页

**文件**：`jav-manager-web/src/components/dashboard/Dashboard.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 14/46 | `<h1 className="mb-6 text-2xl font-bold">Dashboard</h1>` | `<div className="mb-6"><span className="text-eyebrow">Overview</span><h1 className="mt-1 text-2xl font-bold">Dashboard</h1></div>` |

### V2.13 FilterPanel

**文件**：`jav-manager-web/src/components/filter/FilterPanel.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 74 | `rounded-full bg-primary/10` (badge) | `rounded-full bg-secondary` |
| 194 | `rounded-md border` (sort 按钮) | `rounded-full border` |
| 244 | `rounded-md` (dim tab) | `rounded-full` |
| 267 | `rounded-md border` (dim 选项按钮) | `rounded-full border` |
| 327 | `rounded-md border` (Cup 按钮) | `rounded-full border` |

### V2.14 ActiveFiltersBar

**文件**：`jav-manager-web/src/components/filter/ActiveFiltersBar.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 37 | `rounded-md bg-primary/10` | `rounded-full bg-secondary` |
| 42 | `rounded-sm hover:bg-primary/20` | `rounded-full hover:bg-secondary` |

### V2.15 LoginPage

**文件**：`jav-manager-web/src/components/auth/LoginPage.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 66 | `<Card className="w-full max-w-sm">` | `<Card className="w-full max-w-md rounded-[calc(var(--radius)*1.5)]">` |
| 90 | `rounded-md bg-destructive/10` (错误提示) | `rounded-[var(--radius)] bg-destructive/10` |

### V2.16 SettingsViewer

**文件**：`jav-manager-web/src/components/settings/SettingsViewer.tsx`

**变更范围**：由于此文件 606 行较长，核心视觉改动集中在 Card 容器圆角和按钮形状。需扫描全文替换：

| 模式 | 替换为 |
|------|--------|
| `rounded-xl` | `rounded-[var(--radius)]` |
| `shadow-sm` (卡片容器) | `shadow-md` |
| `rounded-md` (按钮/标签) | `rounded-full` |

### V2.17 AppLayout — FilterPanel 容器

**文件**：`jav-manager-web/src/components/layout/AppLayout.tsx`

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 55 | `backdrop-blur-sm` | `backdrop-blur-xl` |
| 60 | `rounded-t-2xl` | `rounded-t-[calc(var(--radius)*1.5)]` |

---

## V3 — 动效统一（0.5 天）

### V3.1 全局 transition（已在 V1.1 `@layer base` 中完成）

确认以下组件的 transition 不被硬编码覆盖：
- 所有按钮：依赖 V1.1 全局 `transition: 180ms ease`（已设置）
- 所有卡片：需在 V2 中已添加 `transition-all duration-180` 或 `transition-transform duration-180`

### V3.2 FilterPanel 入场动画

**文件**：`jav-manager-web/src/components/layout/AppLayout.tsx`

**变更**：将当前的直接显示改为 slide-up 动画

| 行号 | 当前代码 | 替换为 |
|------|---------|--------|
| 53-66 | FilterPanel 容器（当前直接显示） | 添加 `animate-in slide-in-from-bottom duration-300` Tailwind 动画类 |

具体替换第 59-61 行：
```
- className={cn(
-   "relative w-full md:max-w-md max-h-[85vh] flex flex-col rounded-t-[calc(var(--radius)*1.5)] bg-background shadow-2xl overflow-hidden",
-   "translate-y-0 transition-transform duration-300 ease-out"
- )}
+ className={cn(
+   "relative w-full md:max-w-md max-h-[85vh] flex flex-col rounded-t-[calc(var(--radius)*1.5)] bg-background shadow-2xl overflow-hidden",
+   "animate-in slide-in-from-bottom duration-300 ease-out"
+ )}
```

遮罩层第 55 行添加淡入：
```
- className="absolute inset-0 bg-black/40 backdrop-blur-xl transition-opacity duration-200"
+ className="absolute inset-0 bg-black/40 backdrop-blur-xl animate-in fade-in duration-200"
```

---

## V4 — 硬编码颜色清理（0.5 天）

### V4.1 全局搜索替换清单

以下替换应全局执行（跨所有 `.tsx` 文件）：

| 搜索 | 替换为 | 涉及文件 |
|------|--------|---------|
| `fill-red-500` | `fill-destructive` | MovieCard, MovieDetail, VideoPlayer, ActorDetail |
| `text-red-500` | `text-destructive` | 同上 |
| `fill-yellow-500` | `fill-[#ff9500]` | MovieCard, MovieDetail |
| `text-yellow-500` | `text-[#ff9500]` | MovieCard, ActorDetail |
| `text-yellow-400` | `text-[#ff9500]` | MovieCard |
| `text-yellow-400/500` | `text-[#ff9500]` | MovieCard |
| `hsl(var(--card))` (在 Recharts 中) | `var(--card)` | TopChart, TrendChart |
| `hsl(var(--border))` (在 Recharts 中) | `var(--border)` | TopChart, TrendChart |
| `bg-blue-500/10` | `bg-[var(--brand-50)]` | StatCards |
| `text-blue-400` | `text-[var(--brand-500)]` | StatCards |
| `bg-green-500/10` | `bg-[var(--state-success)]/10` | StatCards |
| `text-green-400` | `text-[var(--state-success)]` | StatCards |
| `bg-purple-500/10` | `bg-[var(--chart-4)]/10` | StatCards |
| `text-purple-400` | `text-[var(--chart-4)]` | StatCards |
| `bg-yellow-500/10` | `bg-[#ff9500]/10` | StatCards |
| `text-yellow-400` (StatCards) | `text-[#ff9500]` | StatCards |

### V4.2 图表 Tooltip 统一

已在 V2.9 和 V2.10 中处理。确认所有 `contentStyle` 已更新为：

```ts
{
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "999px",
  fontSize: "12px",
  padding: "6px 12px",
}
```

### V4.3 空状态统一

在以下文件的空状态区域，确认文字使用 `text-muted-foreground`：

- `MovieGrid.tsx`：已使用 ✓
- `ActorGrid.tsx`：已使用 ✓
- `Dashboard.tsx`：已使用 ✓

### V4.4 移除无用导入

完成 V2.2 MovieCard 重写后，检查 `package.json` 是否可以移除 `react-parallax-tilt`：

**如果 MovieCard 是唯一使用 Tilt 的组件**（需确认），则在 V2.2 完成后：
- 执行 `npm uninstall react-parallax-tilt`

---

## 验证检查清单

每个阶段完成后执行以下检查：

### V1 完成后
- [ ] 浅色模式：primary 按钮为 Apple Blue (#007aff)
- [ ] 深色模式：primary 按钮为 #2e8dff
- [ ] 所有卡片圆角为 16px
- [ ] 按钮为胶囊形（rounded-full）
- [ ] 输入框高度为 44px，胶囊形
- [ ] Google Fonts 已加载（Network 面板可见 DM Sans 请求）
- [ ] 图表颜色已跟随新 tokens

### V2 完成后
- [ ] Navbar 高度 44px，品牌名大写
- [ ] MovieCard 无 Tilt、无 stagger、无双 DOM
- [ ] MovieCard hover 有微浮 + shadow 效果
- [ ] 演员评分颜色为蓝色而非黄色
- [ ] 所有标签/按钮为胶囊形
- [ ] 深色模式下视觉一致性

### V3 完成后
- [ ] FilterPanel 有 slide-up 入场动画
- [ ] 全局 transition 节奏统一

### V4 完成后
- [ ] 全局搜索 `fill-red-500` 返回 0 结果
- [ ] 全局搜索 `text-yellow-500` 返回 0 结果
- [ ] 图表 tooltip 为胶囊形
- [ ] `react-parallax-tilt` 已从 package.json 移除

---

## 风险控制

1. **分步提交 Git**：每个 V 阶段完成后 git commit，方便回滚
2. **V1.1 是最大的单次变更**：替换 `index.css` 后可能需要微调个别组件的对比度
3. **MovieCard 重写是最大的行为变更**：虽然简化了代码，但 hover 效果完全不同，需要实际测试体验
4. **深色模式需逐页检查**：token 替换后 dark mode 的映射需要视觉验证
5. **Chart 组件的 CSS 变量兼容性**：Recharts 的 `fill` 属性使用 CSS 变量需要确认浏览器支持（现代浏览器均支持）
