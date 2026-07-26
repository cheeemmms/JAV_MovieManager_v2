# JAV MovieManager v2 — 前端视觉体验升级报告

> 设计约束：Apple Design Library (dl_builtin_apple)
> 审查范围：`jav-manager-web/src/` 全部 59 个源文件，约 5800 行代码
> 审查日期：2026-06-26
> 聚焦：视觉观感、UX 体验、动效、主题、布局（不含性能优化）

---

## 一、当前视觉现状 vs Apple Design Library 对比

### 1.1 颜色系统

| 维度 | 当前项目 | Apple Design Library | 差距 |
|------|---------|---------------------|------|
| 主色调 | `oklch(0.205 0 0)` 纯黑 | `#007aff` Apple Blue | **完全不同** — 当前是黑/白中性，Library 用品牌蓝 |
| 背景层级 | 2 级 (`#fff` / `#1d1d1f`) | 10 级 (50-900) | **层级不够** — 缺少中间过渡色 |
| 功能色 | 仅 destructive (红) | success `#34c759` + error `#ff3b30` | **缺少 success 色** — 收藏心形用硬编码 `red-500` |
| 文本色阶 | `oklch` 2 级 (黑/灰) | 10 级 (50-900)，严格遵循 Apple HIG | **过于简单** — muted-foreground 和 foreground 之间缺少层次 |
| 图标色 | 无独立 token | 10 级独立色阶 `--icon-*` | **缺失** |
| 边框/分隔 | `oklch(0.922 0 0)` / `oklch(1 0 0 / 10%)` | 精确灰阶 `--border: var(--background-300)` | **尚可** — 但用 oklch 不够直观 |
| Chart 色 | 5 色暖色系 | Apple 系统 5 色 (绿/蓝/橙/紫/粉) | **差异大** |

**核心问题**：当前项目使用 shadcn/ui 默认 neutral 色板（纯黑白灰），**没有任何品牌色**。Apple Design Library 提供了以 `#007aff` 为核心的完整 10 级色阶体系，视觉上从"工具软件"跃升到"Apple 级产品"。

### 1.2 排版系统

| 维度 | 当前项目 | Apple Design Library | 差距 |
|------|---------|---------------------|------|
| 正文字体 | 系统默认 (system-ui) | DM Sans + system-ui fallback | **需要引入** |
| 等宽字体 | 系统默认 | JetBrains Mono | **需要引入** |
| 字号层级 | Tailwind 默认 `text-sm/text-lg/text-2xl/text-3xl` | 11px eyebrow / 13px body / 15px title / 18px display | **缺少精细层级** |
| 字重 | 默认 400/700 | 400/600/700 三级 + letter-spacing 控制 | **尚可** |
| 行高 | 默认 | 1.15 (title) / 1.25 (body) | **需要调优** |

### 1.3 圆角与阴影

| 维度 | 当前项目 | Apple Design Library | 差距 |
|------|---------|---------------------|------|
| 全局圆角 | `0.625rem` (10px) | `1.2rem` (19.2px) | **太小** — Apple 风格需要更大圆角 |
| 卡片圆角 | `rounded-lg` (8px) / `rounded-xl` (12px) | `var(--radius)` = 19.2px | **明显偏小** |
| 阴影系统 | 仅有 `shadow-sm` / `shadow-2xl` (2级) | 8 级阴影 (2xs → 2xl) | **层级缺失** |
| 按钮圆角 | shadcn 默认 (6px) | 完全胶囊 `rounded-full` | **风格完全不同** |

### 1.4 间距与布局

| 维度 | 当前项目 | Apple Design Library | 差距 |
|------|---------|---------------------|------|
| 基础间距单位 | Tailwind 默认 4px | `--spacing: 0.24rem` (~3.84px) | **微调即可** |
| 页面最大宽度 | 1400px (Navbar)/1920px (Grid) | Apple 无严格限制，但推荐 1440px 内容区 | **尚可** |
| 内容区 padding | `px-4` / `px-6` | `calc(var(--spacing) * 3)` ~ 11.5px (组件级) | **需要统一** |
| 卡片内间距 | Tailwind 默认 `p-4` | `calc(var(--spacing) * 5)` ~ 19.2px | **偏紧** — 需要更大呼吸空间 |
| 网格 gap | `gap-4` (16px) | 8px (Product Grid) | **过大** — Apple 网格用更紧凑间距 |

### 1.5 组件风格

| 组件 | 当前项目 | Apple Design Library 差距 |
|------|---------|---------------------|
| **Navbar** | 浅色背景 + `backdrop-blur`，高度 56px | 深色 44px，紧凑大写 brand 标识 — **风格完全不同** |
| **按钮** | shadcn 默认：方角/小圆角 | 完全胶囊形，尺寸 40/48/56 三档 — **形状冲突** |
| **卡片** | `rounded-xl` + border + `shadow-sm` | `var(--radius)` 大圆角 + border + `shadow-md`，hover 时 `translateY(-2px)` + `shadow-lg` — **需要更大圆角 + hover 动画** |
| **输入框** | shadcn 默认 h-9 | h-44px，圆角对齐 `--radius` — **高度偏小** |
| **筛选标签按钮** | 方角 `rounded-md` | 胶囊 `rounded-full` — **形状冲突** |
| **筛选面板** | 底部抽屉 + 半透明遮罩 | Apple 倾向右侧推入面板或模态 — **可接受，但需要精修** |
| **MovieCard** | 海报占位 + Tilt 视差 + 悬浮放大 | Product Grid：1:1 媒体 + eyebrow + title + price — **结构完全不同** |

### 1.6 动效

| 维度 | 当前项目 | Apple Design Library | 差距 |
|------|---------|---------------------|------|
| 卡片进场 | `framer-motion` opacity + y + stagger 0.05s | 无 stagger，仅 hover transform — **需要去掉 stagger** |
| 卡片悬浮 | Tilt 视差 + 淡入淡出双 DOM | `translateY(-2px)` + `shadow-lg` 升级 — **需要简化** |
| 页面转场 | `motion` opacity 0→1 | Apple 无显式页面转场，依赖浏览器原生 — **可保留但需轻量化** |
| 交互反馈 | 基本无微交互 | `transition: 0.18s ease` 统一节奏 — **需要统一 transition 规范** |
| 筛选面板 | 无动画，直接显示/隐藏 | 需要 slide-up + backdrop-blur 入场 — **需要增加** |

---

## 二、视觉升级方向

### 方向 A：品牌主题化（Apple Blue 核心）

引入 Apple Design Library 的完整色彩体系，以 `#007aff` 为主品牌色。从"灰色工具软件"变为"有品牌感的产品"。

### 方向 B：组件风格 Apple 化

将按钮、卡片、导航栏、输入框、标签等核心组件调整为 Apple 风格：大圆角、胶囊按钮、深色导航栏、精准阴影层级。

### 方向 C：排版与间距精调

引入 DM Sans 字体，建立 4 级标题层级 (11px/13px/15px/18px)，统一内容间距为 Apple 规范。

### 方向 D：动效节奏统一

去掉 stagger 动画，统一所有 transition 为 `0.18s ease`，卡片 hover 用 `translateY + shadow` 替代 Tilt 双渲染。

### 方向 E：页面级视觉改造

对 6 个核心页面逐一进行 Apple 风格精修：MovieGrid、MovieDetail、VideoPlayer、ActorGrid/Detail、Dashboard、Settings。

---

## 三、具体可落实升级计划

### 阶段 V1：主题基础设施（1 天）

**目标**：替换整个颜色/排版/间距/阴影 token，所有组件立刻获得 Apple 视觉感。

#### V1.1 更新 `index.css` — 引入 Apple Design Tokens

操作：用 Apple Design Library 的 `colors_and_type.css` 替换当前 `index.css` 的 `:root` 和 `.dark` 定义。

具体变更：

```css
/* 替换 :root 中的所有 CSS 变量 */

/* 圆角 */
--radius: 1.2rem;  /* 从 0.625rem → 1.2rem */

/* 基础间距 */
--spacing: 0.24rem;

/* 字体 */
--font-sans: DM Sans, ui-sans-serif, system-ui;
--font-mono: JetBrains Mono, monospace;

/* 阴影 8 级 */
--shadow-2xs: 0 1px 2px -1px rgba(0,0,0,0.04);
--shadow-xs: 0 1px 2px 0 rgba(0,0,0,0.04);
--shadow-sm: 0 1px 2px 0 rgba(0,0,0,0.05), 0 1px 3px -1px rgba(0,0,0,0.05);
--shadow: 0 2px 4px -1px rgba(0,0,0,0.06), 0 1px 2px -1px rgba(0,0,0,0.05);
--shadow-md: 0 4px 8px -2px rgba(0,0,0,0.06), 0 2px 4px -2px rgba(0,0,0,0.05);
--shadow-lg: 0 8px 24px -8px rgba(0,0,0,0.08), 0 4px 8px -4px rgba(0,0,0,0.05);
--shadow-xl: 0 16px 40px -10px rgba(0,0,0,0.10), 0 8px 16px -8px rgba(0,0,0,0.06);
--shadow-2xl: 0 24px 64px -12px rgba(0,0,0,0.12);

/* 完整品牌色 10 级 */
--brand-50: #e8f2ff; --brand-100: #cfe5ff; --brand-200: #9fcbff;
--brand-300: #66abff; --brand-400: #2e8dff; --brand-500: #007aff;
--brand-600: #0064d6; --brand-700: #004fad; --brand-800: #003b82;
--brand-900: #00275a;

/* 背景色 10 级 */
--background-50: #ffffff; --background-100: #f7f7fa; --background-200: #f2f2f7;
--background-300: #e5e5ea; --background-400: #d1d1d6; --background-500: #aeaeb2;
--background-600: #8e8e93; --background-700: #3a3a3c; --background-800: #1c1c1e;
--background-900: #000000;

/* 文本色 10 级 */
--text-50: #f5f5f7; --text-100: #e3e3e8; --text-200: #c7c7cc; --text-300: #aeaeb2;
--text-400: #8e8e93; --text-500: #6e6e73; --text-600: #48484a; --text-700: #3c3c43;
--text-800: #1d1d1f; --text-900: #000000;

/* 功能色 */
--state-success: #34c759; --state-success-dark: #30d158;
--state-error: #ff3b30; --state-error-dark: #ff453a;

/* Semantic 映射 — light */
--background: var(--background-50);
--foreground: var(--text-800);
--primary: var(--brand-500);
--primary-foreground: var(--background-50);
--secondary: var(--background-200);
--muted: var(--background-200);
--muted-foreground: var(--text-400);
--accent: var(--background-100);
--destructive: var(--state-error);
--border: var(--background-300);
--ring: var(--brand-500);

/* Semantic 映射 — dark */
.dark {
  --background: var(--background-900);
  --foreground: var(--text-50);
  --card: var(--background-800);
  --primary: var(--brand-400);
  --secondary: var(--background-800);
  --muted: var(--background-800);
  --muted-foreground: var(--text-400);
  --accent: var(--background-700);
  --destructive: var(--state-error-dark);
  --border: var(--background-700);
  --ring: var(--brand-400);
}
```

**影响**：替换后所有使用 shadcn 语义 token 的组件自动获得 Apple 色彩。`--radius` 变大后卡片、按钮、输入框自动更圆润。需要同步调整 shadcn `button.tsx` / `card.tsx` 等基础组件的硬编码值。

#### V1.2 引入字体

在 `index.html` 的 `<head>` 添加：
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

在 `index.css` 的 `@layer base` 中：
```css
body {
  font-family: var(--font-sans);
}
```

#### V1.3 更新 `@theme inline` 块

将 `index.css` 中 `@theme inline` 的颜色 token 全部改为引用 Apple 色阶：
```css
@theme inline {
  --radius-sm: calc(var(--radius) - 6px);
  --radius-md: calc(var(--radius) - 4px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  /* ... 其余照搬 semantic tokens ... */
  --font-sans: DM Sans, ui-sans-serif, system-ui;
  --font-mono: JetBrains Mono, monospace;
}
```

#### V1.4 更新 shadcn/ui 基础组件

需要手动调整的文件（`src/components/ui/`）：

| 文件 | 变更 |
|------|------|
| `button.tsx` | 所有按钮加 `rounded-full` (胶囊形)；primary 按钮用 `var(--primary)` |
| `input.tsx` | `rounded-full`；高度 44px (`h-11` → `h-[44px]`) |
| `card.tsx` | `rounded-[var(--radius)]`；hover 加 `translateY(-2px) transition-transform` |
| `dialog.tsx` | `rounded-[calc(var(--radius)*1.2)]` |
| `slider.tsx` | track 色改为 `var(--primary)` |
| `checkbox.tsx` | checked 色改为 `var(--primary)` |

#### V1.5 添加新的 utility CSS classes

```css
@layer base {
  .text-brand { color: var(--primary); }
  .bg-brand { background: var(--primary); }
  .bg-brand-subtle { background: var(--brand-50); }
  .text-eyebrow {
    color: var(--muted-foreground);
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .shadow-card { box-shadow: var(--shadow-md); }
  .shadow-card-hover { box-shadow: var(--shadow-lg); }
}
```

---

### 阶段 V2：核心页面视觉改造（2-3 天）

**目标**：逐一改造 6 个核心页面的视觉风格，使其符合 Apple 设计语言。

#### V2.1 Navbar 改造

**当前**：56px 高，白色/透明背景，小圆角按钮
**目标**：44px 高，`--sidebar` (light: `#f2f2f7`, dark: `#1c1c1e`) 背景，品牌名大写 12px 700 weight

具体改动：
- 高度 `h-14` → `h-[44px]`
- 背景改为 `bg-[var(--sidebar)]`
- "JAV Manager" → 全大写 "JAV MANAGER"，`font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase`
- 导航链接改为胶囊按钮样式 (圆角 999px，hover 时 `bg-secondary`)
- 图标按钮大小对齐 44px 触摸热区
- 移动端 DropdownMenu 保持，但触发按钮改为 44x44

#### V2.2 MovieGrid + MovieCard 改造

**当前**：`gap-4`(16px) + 海报 2:3 比例 + Tilt 视差 + stagger 动画 + 悬浮双 DOM
**目标**：`gap-2`(8px) + 海报保持 2:3 + 无 Tilt + 无 stagger + hover 时 `translateY(-2px) + shadow-lg` + 简化悬浮信息

具体改动：
- 网格 gap：`gap-4` → `gap-2`
- 卡片圆角：`rounded-lg` → `rounded-[var(--radius)]` (~19px)
- **移除 `react-parallax-tilt`**：删除 Tilt 包裹，用纯 CSS `transition-transform` + hover `translateY(-2px)` 替代
- **移除 stagger animation**：删除 `initial={{ opacity: 0, y: 20 }} transition={{ delay: index * 0.05 }}`
- **简化悬浮 overlay**：不再创建 duplicate DOM，改用 CSS `group-hover` + `scale(1.02)` 微放大 + 底部信息条 `translate-y-0` 滑出
- 进度条：`bg-primary` 自动跟随主题色（V1 token 替换后已生效）
- 收藏心形：用 `var(--state-error)` / `var(--state-success)` 替代硬编码红色
- 加载骨架屏：`animate-pulse rounded-[var(--radius)] bg-muted`

#### V2.3 MovieDetail 改造

**当前**：snap-scroll 双区域 + 固定定位全屏
**目标**：保持 snap-scroll 结构，但优化视觉细节

具体改动：
- 返回按钮改为 text-only "Back" + 左箭头，11px eyebrow 风格
- 海报圆角对齐 `--radius`
- 播放按钮改为胶囊形 `rounded-full`
- 元数据区用更大的呼吸空间（`gap-6` → `gap-8`）
- 演员标签改为胶囊形 `rounded-full`（目前是 `rounded-md`）
- Genre/Tag 标签加 `hover:translate-y-0.5` 微浮效果（已存在，确认保留）
- Section 标题用 `.text-eyebrow` utility class
- 背景图模糊改为 `blur(40px) saturate(1.2)` 增强

#### V2.4 VideoPlayer 改造

**当前**：全屏黑色 + 顶部返回 + 底部信息 + 推荐影片
**目标**：优化视觉层次和信息密度

具体改动：
- 标题区背景：纯黑 → `bg-gradient-to-t from-black/60 to-transparent`
- 收藏按钮改为胶囊形
- Resume prompt：圆角对齐 `--radius`，CTA 按钮改为胶囊 `rounded-full`
- HEVC/Error 横幅：改为 `rounded-full` 胶囊形
- 推荐影片区标题用 `.text-eyebrow`
- 推荐影片卡片：用简化版（不要 Tilt），海报 + 番号一行，无 hover overlay

#### V2.5 ActorGrid + ActorDetail 改造

**当前**：列表式卡片 + 头像圆形
**目标**：Apple Product Grid 风格

具体改动：
- ActorGrid：卡片圆角 `rounded-[var(--radius)]`，hover `translateY(-1px) shadow-lg`
- 头像：`rounded-full` 保持（Apple 也用圆形头像）
- 评分数字：改用 `text-brand` (Apple Blue) 替代 `text-yellow-500`
- Body 数据（三围等）：用 `text-muted-foreground` 降低视觉权重
- ActorDetail：信息区更大间距，section 标题用 eyebrow 风格
- 影片网格 gap 改为 `gap-2`

#### V2.6 Dashboard 改造

**当前**：stat cards + chart + heatmap
**目标**：Apple 数据可视化风格

具体改动：
- StatCards：圆角 `rounded-[var(--radius)]`，图标背景色改为 `bg-brand-subtle` + `text-brand`
- 图标颜色统一：Movies=brand, Plays=success, Actors=purple, Rating=yellow
- TopChart/TrendChart：容器圆角对齐 `--radius`，bar/line 颜色使用 `var(--chart-*)`
- Heatmap：热力色改为 `var(--brand-400)` 蓝色系（从 emerald 改为 brand），或保持绿色但用 `var(--state-success)`
- Tooltip：圆角改为 `rounded-full`

#### V2.7 FilterPanel 改造

**当前**：底部抽屉 + 方角标签按钮
**目标**：Apple 风格底部抽屉

具体改动：
- 遮罩层加 `backdrop-blur-xl`（已存在 `backdrop-blur-sm`，升级）
- 面板圆角：`rounded-t-2xl` → `rounded-t-[calc(var(--radius)*1.5)]`
- 标签按钮改为胶囊形 `rounded-full`
- Slider track 色改为 `var(--primary)`（跟随 theme）
- 分隔线改为更细 `border-background-300`

#### V2.8 Settings + Login 改造

**当前**：shadcn Card + 标准表单
**目标**：Apple 表单风格

具体改动：
- Card 容器：`rounded-xl` → `rounded-[var(--radius)]`
- Input 高度：`h-11` → `h-[44px]`
- 扫描按钮改为胶囊 `rounded-full`
- CardHeader 标题加 eyebrow 风格分类标签
- Remote Access 面板的警告横幅：圆角对齐 `--radius`
- 登录页 Card：`max-w-sm` → `max-w-md`，圆角 `rounded-[calc(var(--radius)*1.5)]`

---

### 阶段 V3：动效与微交互（0.5 天）

**目标**：统一动效节奏，增加微交互。

#### V3.1 全局 transition 规范

在 `index.css` 中：
```css
@layer base {
  a, button, input, [role="button"] {
    transition-property: color, background-color, border-color, box-shadow, transform, opacity;
    transition-duration: 180ms;
    transition-timing-function: ease;
  }
}
```

#### V3.2 卡片 hover 统一化

所有卡片组件的 hover 效果统一为：
```css
transition: transform 180ms ease, box-shadow 180ms ease;
&:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
}
```

#### V3.3 FilterPanel 入场动画

底部抽屉增加 slide-up 动画（可使用 Tailwind 的 `animate-slide-up` 或 Framer Motion）：
- backdrop：opacity 0 → 1, 200ms
- panel：translateY(100%) → translateY(0), 300ms ease-out

#### V3.4 SearchBar (cmdk) 样式

- Dialog 容器圆角：`rounded-[var(--radius)]`
- 搜索结果 hover：`bg-secondary` + `rounded-full`
- 快捷键标签：用 `rounded-full bg-muted` 样式

---

### 阶段 V4：清理性视觉修复（0.5 天）

**目标**：修复视觉不一致问题。

#### V4.1 硬编码颜色替换

| 当前 | 替换为 | 位置 |
|------|--------|------|
| `text-blue-400` | `text-brand` | StatCards |
| `bg-blue-500/10` | `bg-brand-subtle` | StatCards |
| `text-green-400` | `text-success` | StatCards |
| `bg-green-500/10` | `bg-success/10` | StatCards |
| `text-purple-400` | 保留紫色或改 brand | StatCards |
| `text-yellow-400/500` | `text-[#ff9500]` (Apple Orange) | MovieCard/ActorDetail |
| `fill-red-500` `text-red-500` | `fill-destructive` `text-destructive` | MovieCard/MovieDetail |
| `#f472b6` | `var(--chart-5)` 或保留 | TopChart |
| `#60a5fa` | `var(--brand-400)` 或 `var(--chart-2)` | TopChart/TrendChart |
| `#34d399` | `var(--state-success)` | TopChart |
| `#a78bfa` | `var(--chart-4)` | TopChart |
| `bg-emerald-400/*` | `bg-brand-400/*` | Heatmap |

#### V4.2 图表 Tooltip 统一

所有 Recharts Tooltip 的 `contentStyle` 统一为：
```ts
{
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "999px",  // 胶囊
  fontSize: "12px",
  padding: "6px 12px",
}
```

#### V4.3 移除视觉噪声

- 移除 `Navbar` 中 logo 的 `font-bold text-lg`，改为 eyebrow 风格
- 移除 ActiveFiltersBar 中过于饱和的 `bg-primary/10`，改为 `bg-secondary`
- Dashboard 页面标题 "Dashboard" 加 eyebrow 分类标签
- 空状态插图统一为 `muted-foreground` 图标 + eyebrow 描述文字

---

## 四、阶段汇总与工作量

| 阶段 | 内容 | 文件数 | 工作量 |
|------|------|--------|--------|
| **V1** | 主题基础（tokens + 字体 + 圆角 + 阴影 + shadcn 基础组件） | ~10 文件 | 1 天 |
| **V2** | 6 个核心页面视觉改造 | ~18 文件 | 2-3 天 |
| **V3** | 动效规范 + 微交互 | ~5 文件 | 0.5 天 |
| **V4** | 硬编码颜色替换 + 图表统一 + 噪声清理 | ~8 文件 | 0.5 天 |

**总计：4-5 天**

---

## 五、升级前后的预期对比

### Before
- 纯黑白灰中性色调，无品牌感
- 小圆角（10px），按钮方角
- 无统一阴影层级
- Tilt 视差 + stagger 动画 + 双 DOM 悬浮
- 硬编码颜色分散在各组件中
- 默认系统字体

### After
- Apple Blue 品牌色 + 10 级色阶体系
- 大圆角（19px）+ 胶囊按钮
- 8 级精细阴影层级
- 纯 CSS hover 微浮 + 统一 180ms ease 节奏
- 全部使用 CSS 变量，主题一键切换
- DM Sans 字体 + 4 级排版层级

---

## 六、风险与注意事项

1. **圆角增大后图片溢出**：MovieCard 海报图片的 `rounded-lg` 需同步改为 `rounded-[var(--radius)]`，否则圆角区域会露出背景色
2. **胶囊按钮与 shadcn/ui 冲突**：shadcn/ui 的 `button.tsx` 默认是圆角，改胶囊后需要确认所有使用 `variant="outline"` 和 `variant="ghost"` 的地方视觉合理
3. **深色模式下对比度**：Apple 色阶中 `text-400 (#8e8e93)` 在 `background-900 (#000)` 上的对比度约 5.7:1，满足 WCAG AA（4.5:1）但不够 AAA（7:1），正文应使用 `text-50 (#f5f5f7)`
4. **`--radius: 1.2rem` 约 19.2px**：可能比当前 `rounded-xl`(12px) 大很多，需要逐步适应。可以先设为 `1rem`(16px) 作为过渡
5. **DM Sans 字体加载**：需要网络加载 Google Fonts，首次访问可能有 FOUT (Flash of Unstyled Text)。可考虑自托管或使用 `font-display: swap`
6. **Heatmap 色彩选择**：当前用 emerald(绿色)，Apple 风格可用 brand-400(蓝色) 或保留绿色(更接近 GitHub 热力图惯例)。建议保留绿色但用 `var(--state-success)` token

---

## 七、不建议在此阶段做的事

- **不换颜色方案方向**：Apple Blue (#007aff) 作为品牌色是既定方向，不要在此阶段重新讨论其他色彩方案
- **不加 dark mode 独立风格**：dark mode 只需跟随 token 映射，不需要额外设计
- **不做响应式大改**：当前的 2-6 列响应式网格已经合理，保持不变
- **不改布局结构**：页面整体结构（Navbar、sidebar、content 区域）保持不变，只改视觉细节
- **不加新组件**：不引入新的 UI 组件库或新的页面结构
