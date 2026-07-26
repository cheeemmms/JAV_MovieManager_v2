# 影片详情页优化执行计划

> 文件：`jav-manager-web/src/components/movies/MovieDetail.tsx`（375 行）
> 设计约束：Apple Design Library
> 本计划为纯视觉/布局优化，不涉及业务逻辑变更

---

## 变更总览

| 区域 | 变更内容 |
|------|---------|
| **布局** | 海报 192px→256px，按钮从海报下方移到标题下方，顶部对齐 |
| **排版** | 番号改为品牌蓝 eyebrow，元数据改为 inline 单行，进度条降低权重 |
| **第二屏** | 沉浸式全屏 fanart + 底部浮层 Synopsis（毛玻璃卡片） |
| **微交互** | 海报 hover shadow-xl，Play 按钮 hover scale |

---

## 具体变更

### 1. Back 按钮（第 100-106 行）

**当前**：
```
<button onClick={handleBack}
  className="inline-flex items-center gap-1.5 text-eyebrow mb-6 hover:text-foreground transition-colors">
  <ArrowLeft className="h-3.5 w-3.5" />
  Back
</button>
```

**保持不变**。已是 Apple eyebrow 风格。

### 2. 海报区域（第 108-150 行）

**当前**：
```
<motion.div className="shrink-0 w-48 mx-auto md:mx-0">
```

**改为**：
```
<motion.div className="shrink-0 w-56 md:w-64 mx-auto md:mx-0">
```

**海报图片**（第 114-118 行）：
**当前**：
```
className="w-full aspect-[2/3] rounded-[var(--radius)] shadow-lg"
```

**改为**：
```
className="w-full aspect-[2/3] rounded-[var(--radius)] shadow-md hover:shadow-xl transition-shadow duration-300"
```

**删除海报下方的所有按钮**（第 119-149 行整个 `<div className="mt-4 space-y-2">` 块）。

### 3. 信息区 — 番号（第 158-160 行）

**当前**：
```
<p className="text-sm text-muted-foreground font-mono tracking-wide">
  {movie.imdbId}
</p>
<h1 className="mt-1 text-3xl font-bold tracking-tight">{movie.title}</h1>
```

**改为**：
```
<p className="text-xs font-mono tracking-[0.15em] text-[var(--brand-500)] font-semibold uppercase">
  {movie.imdbId}
</p>
<h1 className="mt-2 text-3xl font-bold tracking-tight leading-tight">{movie.title}</h1>
```

### 4. 信息区 — 操作按钮（新增，紧接标题后）

在 `</h1>` 之后、元数据 `flex flex-wrap` 之前，插入操作按钮行：

```tsx
<div className="mt-5 flex items-center gap-2">
  <Button className="rounded-full" size="lg" onClick={handlePlay}>
    <Play className="mr-2 h-4 w-4 fill-current" />
    Play
  </Button>
  <Button
    variant="outline"
    size="icon"
    className="rounded-full"
    onClick={handleToggleFavorite}
    disabled={toggleFavorite.isPending}
  >
    <Heart
      className={`h-5 w-5 transition-colors ${
        movie.favorite
          ? "fill-destructive text-destructive"
          : "text-muted-foreground"
      }`}
    />
  </Button>
  <Button
    variant="outline"
    size="icon"
    className="rounded-full"
    onClick={handleOpenFolder}
    disabled={openFolder.isPending}
    title="Open in File Explorer"
  >
    <FolderOpen className="h-5 w-5" />
  </Button>
</div>
```

### 5. 元数据行（第 163-186 行）

**当前**：`flex flex-wrap items-center gap-3 text-sm text-muted-foreground`，每项 `inline-flex items-center gap-1`

**改为** inline 分隔线风格（Apple product page 常用模式）：

```tsx
<div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
  {movie.year > 0 && (
    <span className="inline-flex items-center gap-1.5">
      <Calendar className="h-3.5 w-3.5" />
      {movie.year}
    </span>
  )}
  {movie.runtime > 0 && (
    <span className="inline-flex items-center gap-1.5">
      <Clock className="h-3.5 w-3.5" />
      {Math.floor(movie.runtime / 60)}h {movie.runtime % 60}m
    </span>
  )}
  {movie.rating > 0 && (
    <span className="inline-flex items-center gap-1.5 text-[#ff9500]">
      <Star className="h-3.5 w-3.5 fill-[#ff9500]" />
      {movie.rating.toFixed(1)}
    </span>
  )}
  {movie.playedCount > 0 && (
    <span className="inline-flex items-center gap-1.5">
      <Film className="h-3.5 w-3.5" />
      {movie.playedCount} plays
    </span>
  )}
</div>
```

变更：图标 `h-4→h-3.5`，gap `1→1.5`，增加条件 `{movie.playedCount > 0}`。

### 6. 进度条（第 188-201 行）

**当前**：
```
<h-2 rounded-full bg-muted>
```

**改为**：
```
<h-1 rounded-full bg-muted
```

### 7. 详情网格（第 203-261 行）

**当前**：`grid grid-cols-1 sm:grid-cols-2 gap-4`，每个项目 label/value 上下排列

**改为 inline 单行卡片式**：

```tsx
<Separator className="my-5" />

<div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
  {movie.director && (
    <div className="flex items-center gap-2">
      <User className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Director</span>
      <span
        className="font-medium cursor-pointer hover:text-primary transition-colors"
        onClick={() => handleFilterClick("directors", movie.director!)}
      >
        {movie.director}
      </span>
    </div>
  )}
  {movie.studio && (
    <div className="flex items-center gap-2">
      <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Studio</span>
      <span
        className="font-medium cursor-pointer hover:text-primary transition-colors"
        onClick={() => handleFilterClick("studios", movie.studio!)}
      >
        {movie.studio}
      </span>
    </div>
  )}
  {movie.dateAdded && (
    <div className="flex items-center gap-2">
      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Added</span>
      <span className="font-medium">{movie.dateAdded}</span>
    </div>
  )}
  {movie.releaseDate && (
    <div className="flex items-center gap-2">
      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Released</span>
      <span className="font-medium">{movie.releaseDate}</span>
    </div>
  )}
  {movie.lastPlayedAt && (
    <div className="flex items-center gap-2">
      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">Last Played</span>
      <span className="font-medium">{new Date(movie.lastPlayedAt).toLocaleString()}</span>
    </div>
  )}
</div>
```

变更：
- `grid → flex flex-wrap`（单行流式，自动换行）
- `gap-4 → gap-x-6 gap-y-3`（水平间距更大）
- `items-start → items-center`（垂直居中）
- `mt-0.5` 图标对齐移除（flex items-center 自动对齐）
- label 简化："Date Added"→"Added"，"Release Date"→"Released"
- 双层 div（label + value 上下）→单层（label + value 同行）
- 图标 `h-4→h-3.5`

### 8. Actors/Genres/Tags 区域（第 263-328 行）

**保持结构不变，仅微调间距**：

- Actor 标签 `gap-1.5 → gap-2`
- Genre/Tag 并排 `gap-6 → gap-8`

### 9. 第二屏 — 沉浸式全屏 fanart（第 335-372 行）

**完整替换为**：

```tsx
{(fanartUrl || movie.plot) && (
  <section className="snap-start relative min-h-screen flex flex-col justify-end overflow-hidden">
    {fanartUrl && (
      <img
        src={fanartUrl}
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
      />
    )}
    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />

    {movie.plot && (
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-50px" }}
        transition={{ duration: 0.5 }}
        className="relative z-10 max-w-[1400px] mx-auto w-full px-6 pb-12"
      >
        <div className="max-w-2xl rounded-[var(--radius)] bg-card/70 backdrop-blur-2xl backdrop-saturate-[1.5] border border-border/50 p-8 shadow-lg">
          <h3 className="text-eyebrow mb-3">
            Synopsis
          </h3>
          <p className="text-sm leading-relaxed text-foreground/85">
            {movie.plot}
          </p>
        </div>
      </motion.div>
    )}
  </section>
)}
```

变更：
- fanart 从 `max-w-xl mx-auto` 居中图改为 `absolute inset-0 w-full h-full object-cover` 全屏背景
- gradient 从 none 改为 `from-background via-background/60 to-background/20`（底部实色→顶部透明）
- Synopsis 从居中 `text-center` 改为左对齐底部
- Synopsis 包裹在毛玻璃卡片中：`bg-card/70 backdrop-blur-2xl backdrop-saturate-[1.5] border`
- `justify-end` 让内容吸附底部

---

## 涉及文件

仅 `jav-manager-web/src/components/movies/MovieDetail.tsx`，约 50 行删除 + 80 行新增，净增 ~30 行。

## 验证

1. 第一屏：海报 256px，操作按钮在标题下方，元数据 inline，详情 flex wrap
2. 第二屏：fanart 全屏背景，Synopsis 在底部毛玻璃卡片中左对齐
3. snap scroll 仍然生效
4. 浅色/深色模式均正常
5. 无 fanart 时第二屏不显示
6. 无 plot 时只显示 fanart（无 Synopsis 卡片）
7. 编译通过 `npm run build`
