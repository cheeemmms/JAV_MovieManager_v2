# JAV MovieManager v2 — 前端深度重构升级报告

> 审查范围：`jav-manager-web/src/` 全部 59 个源文件，约 5800 行代码
> 审查日期：2026-06-26

---

## 一、现状评估总览

| 维度 | 评价 | 评分 |
|------|------|------|
| 技术选型 | 优秀 — React 19 + TS 6 + Vite 8 + TW4 + shadcn/ui + Zustand + TanStack Query | 9/10 |
| 代码可读性 | 良好 — 命名规范，结构清晰，但巨型组件拖累整体 | 6/10 |
| 架构分层 | 良好 — services/stores/types/hooks 分层合理，但有职责越界 | 6/10 |
| 类型安全 | 中等 — 核心 types 完善，但 service 层大量 any/手动 cast | 5/10 |
| 可维护性 | 中等偏下 — 巨型组件难维护，逻辑耦合严重 | 4/10 |
| 性能 | 中等 — 有虚拟滚动、Blurhash 等优化，但存在多处性能隐患 | 5/10 |
| 测试覆盖 | 无 | 0/10 |
| 错误处理 | 基础可用 — ErrorBoundary + try-catch，但不够系统化 | 5/10 |

**总体评分：5.5/10 — 可用但急需系统性重构。**

---

## 二、核心问题深度分析

### 2.1 巨型组件问题（最严重）

| 文件 | 行数 | 问题 |
|------|------|------|
| `SettingsViewer.tsx` | 606 | 包含两个组件（SettingsViewer + RemoteAccessPanel），混合了表单管理、API 调用、会话管理、网络检测、密码管理 |
| `VideoPlayer.tsx` | 376 | 播放器逻辑 + 缩略图轮询 + HEVC 检测 + 键盘快捷键 + 推荐影片 + 收藏 + 播放记录 |
| `FilterPanel.tsx` | 354 | 筛选 UI + 折叠面板 + 排序切换 + 多维标签页 + 滑块 + 保存筛选 |
| `MovieDetail.tsx` | 351 | 详情展示 + snap-scroll 双区 + 收藏 + 打开文件夹 + 筛选跳转 |
| `ActorDetail.tsx` | 266 | 演员详情 + 统计 + 评分 + 影片网格 + 排序 |
| `MovieCard.tsx` | 266 | 卡片 + 双渲染（普通 + 悬浮放大）+ 滚动检测 + IntersectionObserver + 视差倾斜 |

**核心矛盾**：每个组件承担了太多职责（UI + 业务逻辑 + 状态管理 + 副作用），违反单一职责原则。修改任何子功能都需要理解整个巨型文件。

### 2.2 路由与布局架构

**当前问题**：
- 路由定义内联在 `App.tsx`，无独立路由配置文件
- `ErrorBoundary` 用 class component 写在 App.tsx 内部，应独立
- `AuthRedirector` 用自定义 DOM 事件 (`auth:required`) 做认证跳转，脆弱且难测试
- 无 lazy loading — 所有页面组件同步导入，首屏 JS 体积无优化
- 无 route guards — 认证保护全靠 window 事件和 QueryClient 的 401 拦截

### 2.3 API 层问题

**`api.ts` (67行)**：
- `fetchJson` 手写错误处理，catch 分支里重新 throw 但 message 不一致
- `getMediaBase()` 的 Android 降级逻辑是平台特例硬编码
- Token 管理函数 (`safeGet/safeRemove`) 在 `api.ts` 和 `authService.ts` 中**重复定义**
- `options.headers` 被 `delete` 修改了调用方传入的对象，是 mutation 副作用

**`movieService.ts` vs `filterService.ts` 职责重叠**：
- `movieService.ts` 有 `useFilterMovies` (enabled: false，未被使用)
- `filterService.ts` 有 `fetchFilteredMovies` 和 `fetchFilterOptions`
- `FilterPanel.tsx` 又自行定义了 `fetchFilterOptions`
- 同一功能散落在三处

**`actorService.ts`**：
- `ActorViewModel` 接口定义在 service 文件中而非 `types/actor.ts`
- `useActorMovies` 手动构建完整的 FilterRequest JSON（15+ 个字段），应复用 filterStore

### 2.4 状态管理问题

**`filterStore.ts`**：
- `buildApiRequest` 手动逐字段映射，完全可以 `omit` + spread 代替
- `setFilter` 用 `(key: string, value: unknown)` — 完全无类型安全，任何地方可以 set 任何 key
- `ActiveFiltersBar` 通过 `store[key as keyof typeof store]` 做 runtime 访问，绕过 TypeScript 检查

**`shuffleStore.ts`**：
- 在 Zustand store 里直接做网络请求（`fetchJson`），违反 stores 只管 UI 状态的原则
- 缓存策略用 sessionStorage，但 store 本身也有 ids/index 状态 — 双重来源

**`playerStore.ts`**：
- 只有 3 个字段，且几乎只被 VideoPlayer 使用 — 过度抽象，可以直接用组件内 state

### 2.5 类型安全问题

- `authService.ts` 中 `getAuthStatus`、`getSessions` 等函数的返回类型用内联对象而非 interface
- `actorService.ts` 的 `ActorViewModel` 与 `types/actor.ts` 的 `Actor` 重复且不一致
- `ArtPlayerWrapper.tsx` 用 `as Promise<...>` 做类型断言而非正确泛型
- `filterStore` 的 `setFilter(key: string, value: unknown)` 允许任意赋值
- `SettingsViewer` 用 `Record<string, string>` 表示 settings，所有值都是 string，需手动转换

### 2.6 性能隐患

| 问题 | 位置 | 影响 |
|------|------|------|
| MovieCard 双渲染 | 悬浮时创建 fixed 定位的 duplicate DOM | 3000+ 影片时 DOM 节点翻倍 |
| 每张卡片 5 个 useEffect | `MovieCard.tsx` | 滚动时大量 observer/listener 工作 |
| `index * 0.05` stagger | `MovieCard.tsx` L142 | 第 100 张卡片延迟 5 秒出现 |
| `JSON.stringify(filterState)` 做 queryKey | `MovieGrid.tsx` L79 | 每次渲染都序列化整个 filter 状态 |
| `movies.indexOf(firstMovie)` 线性查找 | `MovieGrid.tsx` L189 | O(n) 查找在虚拟滚动中频繁调用 |
| Tilt 组件双重渲染 | `MovieCard.tsx` 在普通态和悬浮态各一个 | GPU compositing 成本 |
| 无图片 lazy loading 协调 | 滚动时可能同时加载上百张图片 | 带宽和内存压力 |
| VideoPlayer 中 MovieCard | 推荐影片用完整 MovieCard（含 Tilt + hover）| 不必要的复杂度 |

### 2.7 死代码与未使用文件

| 文件 | 状态 |
|------|------|
| `filter/MultiSelect.tsx` | **未使用** — FilterPanel 改用了 tab 按钮式筛选 |
| `filter/ActorSearch.tsx` | **未使用** — 同上 |
| `movieService.ts` → `useFilterMovies` | **enabled: false**，无组件调用 |
| `movieService.ts` → `useMovies` | **未被使用**（MovieGrid 用 useInfiniteQuery） |
| `ui/navigation-menu.tsx` | shadcn/ui 生成但未在项目中使用 |
| `ui/drawer.tsx` | shadcn/ui 生成但未在项目中使用 |
| `assets/hero.png` | 未被任何组件引用 |
| `assets/react.svg` | Vite 模板残留 |
| `assets/vite.svg` | Vite 模板残留 |

### 2.8 代码重复

- `calcAge()` 在 `ActorGrid.tsx` 和 `ActorDetail.tsx` 中重复定义
- `sortOptions` 在 `FilterPanel.tsx` 和 `ActorDetail.tsx` 中重复定义
- Token safeGet/safeRemove 在 `api.ts` 和 `authService.ts` 中重复定义
- `fetchFilterOptions` 在 `filterService.ts` 和 `FilterPanel.tsx` 中重复定义
- `formatDuration` 在 `ActorDetail.tsx` 中定义，但 `Dashboard` 可能也需要
- `relativeTime` 在 `ActorDetail.tsx` 中定义，通用工具应抽取
- MovieCard 内部进度条、收藏图标、元数据展示的 JSX 在普通态和悬浮态中**完全复制**

### 2.9 ErrorBoundary 不足

- 仅在 App.tsx 顶层一个 ErrorBoundary，粒度太粗
- 无错误日志上报（`componentDidCatch` 只 setState，未记录）
- 无 Sentry/LogRocket 等外部错误追踪
- VideoPlayer 等复杂组件应有独立 ErrorBoundary
- API 层错误处理不一致：有的静默 catch，有的 toast.error，有的 throw

### 2.10 其他问题

- **无测试**：零测试覆盖，hooks 和 utils 无法验证
- **无国际化框架**：所有文字硬编码英文（memory-bank 提到 C08 汉化待做，但无 i18n 基础设施）
- **Settings 类型不安全**：`Record<string, string>` 让编译器无法检查 key 名称
- **`lib/constants.ts` 只有 1 行**：`API_BASE = "/api"` — 硬编码无环境变量支持
- **CSS 主题无品牌定制**：使用 shadcn/ui 默认 neutral 色板，全是灰色
- **`react-parallax-tilt`** 库增加包体积但价值有限（桌面端小效果）

---

## 三、重构建议（按优先级排序）

### P0 — 必须做（影响可维护性和可靠性）

#### 1. 拆分巨型组件

**SettingsViewer.tsx (606行) → 拆为 4 个文件**：
```
settings/SettingsViewer.tsx       (~80行，布局编排)
settings/MovieLibrarySettings.tsx (~120行，目录+扫描)
settings/RemoteAccessPanel.tsx    (~250行，已有但应独立文件)
settings/PasswordSection.tsx     (~80行)
settings/NetworkSection.tsx      (~80行)
settings/SessionsSection.tsx     (~60行)
```

**VideoPlayer.tsx (376行) → 拆为 5 个文件**：
```
player/VideoPlayer.tsx            (~120行，编排+路由)
player/PlayerOverlay.tsx          (~60行，Resume/HEVC/Error overlay)
player/PlayerInfo.tsx             (~40行，标题+收藏)
player/RecommendedMovies.tsx      (~40行，同女优推荐)
hooks/useKeyboardShortcuts.ts     (~30行)
hooks/usePreviewPolling.ts        (~40行)
```

**MovieCard.tsx (266行) → 拆为 3 个文件**：
```
movies/MovieCard.tsx              (~100行)
movies/MovieCardOverlay.tsx       (~80行，悬浮态)
movies/MovieCardContent.tsx       (~50行，共享内容 JSX)
```

**FilterPanel.tsx (354行) → 拆为 4 个文件**：
```
filter/FilterPanel.tsx            (~80行)
filter/SortSection.tsx            (~50行)
filter/DimensionSection.tsx       (~100行，标签页+选项)
filter/BodySection.tsx             (~60行)
```

#### 2. 统一 API 层

- 合并 `filterService.ts` 和 `movieService.ts` 的重复功能
- 删除 `FilterPanel.tsx` 内的 `fetchFilterOptions`，统一用 `filterService`
- 抽取 `types/auth.ts`，把 `authService.ts` 的内联类型移出
- 修复 `fetchJson` 中 `delete options.headers` 的 mutation
- 抽取 `lib/storage.ts` 统一 localStorage/sessionStorage 的 safeGet/safeSet

#### 3. 类型安全加固

- `filterStore.setFilter` 改用 discriminated union 或至少 `as keyof FilterState`
- `useSettings()` 返回类型从 `Record<string, string>` 改为 typed settings interface
- `ActorViewModel` 移入 `types/actor.ts`，与 `Actor` 接口统一
- 给 `fetchJson` 加泛型约束，消除 `as` 断言

### P1 — 应该做（影响性能和开发效率）

#### 4. 路由系统改造

- 抽取 `router.tsx`，定义路由配置
- 添加 `React.lazy` + `Suspense` 做路由级代码分割
- 用 `loader` 或 route guard 组件替代 `auth:required` DOM 事件
- ErrorBoundary 按路由粒度配置

#### 5. 消除 MovieCard 性能隐患

- 去掉 stagger animation (`index * 0.05` 延迟)
- 将 5 个 useEffect 合并或减少到 2 个
- 悬浮 overlay 改用 CSS-only 方案或 Portal + 单实例
- 考虑用 CSS `transform: scale()` 替代 fixed 定位 duplicate DOM
- 推荐影片区域用简化的卡片（不要 Tilt + hover）

#### 6. 清理死代码

- 删除 `MultiSelect.tsx`、`ActorSearch.tsx`（未被使用）
- 删除 `movieService.ts` 中 `useFilterMovies`、`useMovies`
- 删除 `ui/navigation-menu.tsx`、`ui/drawer.tsx`
- 删除 `assets/hero.png`、`react.svg`、`vite.svg`

#### 7. 抽取共享工具

- `utils/date.ts` — `calcAge`、`formatDuration`、`relativeTime`
- `lib/storage.ts` — `safeGet`、`safeSet`、`safeRemove`
- `utils/filter.ts` — SortOptions 常量

### P2 — 可以做（提升质量）

#### 8. 错误处理系统化

- 为每个页面路由添加独立 ErrorBoundary
- `componentDidCatch` 增加日志记录
- API 层统一错误处理策略：query 层用 `meta` + `toast`，mutation 层用 `onError`
- 添加全局 unhandledrejection 处理

#### 9. 环境变量支持

```typescript
// lib/constants.ts
export const API_BASE = import.meta.env.VITE_API_BASE || "/api"
```

`vite.config.ts` 增加 `define` 和 `.env.example`

#### 10. 主题/品牌定制

当前主题是 shadcn/ui 默认 neutral（纯灰色），缺少品牌感。建议：
- 设计或引入品牌色彩（主色调）
- 在 `index.css` 的 `:root` 和 `.dark` 中覆盖
- 考虑使用 Design Token 系统

#### 11. 添加基础测试

优先测试：
- `lib/utils.ts`
- `stores/filterStore.ts`
- `hooks/useMediaQuery.ts`
- `hooks/usePlaybackRecording.ts`
- `services/api.ts` 的 fetchJson 逻辑

#### 12. 去除 `react-parallax-tilt`

分析使用价值 vs 包体积贡献。如保留，仅对可见区域的前几张卡片启用。

---

## 四、重构路线图建议

| 阶段 | 内容 | 预估工作量 | 风险 |
|------|------|-----------|------|
| **R1** | 拆分巨型组件 + 清理死代码 | 2-3天 | 低（纯重构，不改行为） |
| **R2** | 统一 API 层 + 类型加固 + 抽取共享工具 | 1-2天 | 低 |
| **R3** | 路由改造 + lazy loading + ErrorBoundary | 1天 | 中（影响加载行为） |
| **R4** | MovieCard 性能优化 | 1天 | 中（涉及动画体验） |
| **R5** | 错误处理 + 环境变量 + 主题定制 | 1天 | 低 |
| **R6** | 添加基础测试 | 1-2天 | 低 |

**总计：7-10 天**

---

## 五、不建议做的事

- **不要换框架**：React 19 + TS + Vite + shadcn/ui + Zustand + TanStack Query 的组合非常现代且合适
- **不要引入 Next.js**：这是桌面应用内嵌的 SPA，不需要 SSR/SSG
- **不要引入 monorepo**：项目规模不需要
- **不要重写全部**：核心架构合理，渐进式重构即可
- **不要现在加 i18n**：等 C08 汉化需求明确后再引入 i18n 框架，不要提前过度工程化
