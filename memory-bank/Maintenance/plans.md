# 实施方案规范

> 项目路径：`D:\Personal_file\VibeCoding\Program\JAV_MovieManager_v2`
>
> **本文角色**：新功能/新阶段的代码级实施方案模板。历史阶段的方案已归档至 [changelog.md](./changelog.md)。

---

## 一、文档模板

新增阶段时，按以下结构编写方案：

```markdown
## 阶段 X：功能名称

> 创建日期：YYYY-MM-DD
> 目标：一句话描述
> 核心方案：技术路线概述
> 约束：不改动原有功能 / 仅新增文件 / 等

### 需求清单

| # | 需求 | 优先级 | 说明 |
|---|------|--------|------|

### 后端任务

| # | 项目 | 文件 | 操作 | 状态 |
|---|------|------|------|------|

### 前端任务

| # | 项目 | 文件 | 操作 | 状态 |
|---|------|------|------|------|

### 涉及文件汇总

| 文件 | 操作 | 说明 |
|---|---|---|
```

---

## 二、项目代码规范

### 命名

- C#: PascalCase (`MovieService.cs`)
- TypeScript 组件: PascalCase (`MovieCard.tsx`)
- TypeScript 工具: camelCase (`api.ts`)
- API 路由: 小写复数 (`/api/movies`)
- 数据库表: 单数 (`Movie`)
- Movie PK: `ImdbId` (string, e.g. "ABCD-123")

### 代码风格

- C#: file-scoped namespace, primary constructor 优先
- TypeScript: interface 优于 type，函数组件 `export function Xxx()`
- 不添加冗余注释，代码自解释
- API_BASE 从 `@/lib/constants` 导入，不硬编码
- Path alias: `@/` → `src/`

### 架构约定

- 后端: Controllers → Services → EF Core → SQLite
- 前端: Zustand stores (UI状态) + TanStack Query (服务端数据)，不混用
- 端口: API 5000, Vite dev 5173 (proxy→5000)
- 数据库: EF Core migrations 管理 schema 变更
- Remote Access: 默认关闭，开启后 HTTPS:5000 + HTTP:5001(媒体) + Token 认证
- ImdbId 正则: `[A-Z]{4}-\d{3,}`

### 前端关键模式

- **图片/视频 URL**: 使用 `getMediaUrl()` 注入 `?token=` query（Remote Access 兼容）
- **API 请求**: 统一使用 `fetchJson`，不直接 `fetch`
- **storage 操作**: 全部 try-catch 安全包装（iOS 隐私模式兼容）
- **移动端**: `@media (hover: hover)` 限定 hover 效果，触屏 Play 按钮始终可见
- **移动端视频**: `<video controls>` 调系统播放器（HEVC 兼容），桌面端用 ArtPlayer

---

## 三、常用技术模式

### FFmpeg 缩略图生成

```
ffmpeg -y -i input.mp4 -vf "fps=1/10,scale=160:90,tile=10xN" -q:v 5 -an sprite.jpg
```
输出到 `<影片目录>/.preview/<ImdbId>-sprite.jpg` + `<ImdbId>-thumbnails.vtt`

### ArtPlayer 缩略图配置

```ts
option.thumbnails = {
  url: spriteUrl,    // 雪碧图 URL
  number: count,     // 总缩略图数
  column: 10,        // 列数
  width: 160,        // 单格宽度
  height: 90,        // 单格高度
}
```

### Kestrel 双端口（Remote Access）

HTTPS:5000（页面 + API）+ HTTP:5001（媒体，Android Chrome 自签证书兼容）。`Program.cs` 中条件绑定。

### Token 认证双通道

`X-Auth-Token` header（API 请求）+ `?token=` query（`<img>`/`<video>` 等浏览器原生加载）。

---

## 四、变更记录

| 日期 | 变更 |
|---|---|
| 2026-05-25 | 从原 plans.md（1135行）精简为规范模板（~120行），历史阶段方案归档至 changelog.md |
