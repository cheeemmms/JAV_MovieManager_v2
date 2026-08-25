# 女演员头像自动维护 — 可行性报告

> 目标：设置页新增按钮，点击后自动从 https://github.com/gfriends/gfriends 拉取新头像、删除不再需要的头像。
> 日期：2026-08-25 ｜ 状态：勘察完成，待方案批准

---

## 一、现状确认（已读源码 + 实测）

**当前头像机制**
- 取图：`ImageController.GetActorPhoto(name)` 在设置项 `ActorPhotoDirectory` 目录下查找 `{name}.jpg`，否则 `{name}.png`，直接返回；**无占位图**。
- 数据：`Actors` 表（Name 唯一索引），**无**头像 URL / 别名专用字段；演员来自 NFO 解析（`XmlProcessor`），扫描时删除无影片关联的孤儿演员。
- 设置：KV 表 `UserSettings`，`ActorPhotoDirectory` 已存在。
- 缺口：**无后台任务 / 进度机制**；**无 HttpClientFactory / 重试 / 代理**（仅 `ScrapeService` 用裸 `HttpClient`，无代理）。

**远端资源（实测）**
- 仓库根 `Filetree.json` 为索引（未压缩 6.5MB，gzip≈1MB），结构：`Content → {公司目录} → {别名key}.jpg = 物理文件?t=时间戳`。
- 物理文件路径：`Content/{公司目录}/{物理文件名.jpg}`，多数带 `AI-Fix-` 前缀（gfriends 推荐的去水印/放大优化版）。
- 下载链路已验证：`https://cdn.jsdelivr.net/gh/gfriends/gfriends@master/Content/{dir}/{file}` 直连返回 200，下载到真实 JPEG（78KB，**无需代理**）。
- 本地运行库 39 名演员实测命中：**37/39 精确命中（95%）**，仅 miss 2（新川空、竹内咲奈）——此前 0 命中是脚本 bug，非数据问题。
- 陷阱：本地名含中日异体字（如 `澪` 中文 U+6FAA vs 日文 U+6F02），需 NFKC 归一 + 异体字映射表提升命中。

---

## 二、推荐技术方案

**1. 新增设置项（KV，无需改表结构）**
- `ActorAvatarRepoBaseUrl`：默认 jsDelivr CDN，可改 raw.githubusercontent 或其他镜像。
- `ActorAvatarUseAIFix`（默认 true）：优先用 `AI-Fix-` 优化图。
- `ActorAvatarProxyUrl`（可选）：应对未来网络不稳。

**2. 后端新服务 `ActorAvatarSyncService`**
- 拉取 `Filetree.json`（gzip、超时、重试、可选代理），构建 `别名key → (目录, 物理文件)` 索引。
- 匹配：本地 `Actor.Name` 与别名 key 精确比对；miss 走宽松回退（去括号、NFKC、异体字映射）。
- 下载：对每个库内演员，下载 `Content/{dir}/{file}` → 保存为 **`{Actor.Name}.jpg`** 到 `ActorPhotoDirectory`（覆盖式更新）。与现有取图逻辑**完全兼容，无需改 `ImageController`**。
- 清理：扫描目录，文件名（去扩展名）不在"当前库演员名集合"的 → 删除。**默认只删"演员已不在影片库"的头像**，保留不在索引中的手动精品。
- 返回统计：新增 / 更新 / 未变 / 未匹配 / 删除 数量。

**3. 执行方式（需确认，见下）**
- A 同步阻塞：`POST /api/actors/sync-avatars` 请求内完成，返回统计。几十个演员几秒；库大（千级）可能超时。
- B 后台任务 + 进度：新增轻量 `BackgroundService` + 任务状态 + 前端轮询/SignalR。体验好、可扩展。

**4. 前端**
- `SettingsViewer` 的 Movie Library 卡片新增 **"Update Avatars"** 按钮，照抄 "Start Scan" 样板（`Button` + `Loader2` + `isPending`），调用新 API；可选进度条。

---

## 三、风险与注意
- **法律**：gfriends 声明仅限学术/非商业、版权归原主。建议程序仅本地取用、不在发行包捆绑头像库，UI 加免责说明。
- **误删**：清理默认仅删"演员已从库移除"的头像；不删索引无覆盖的手动精品。
- **网络**：默认 jsDelivr 已验证可达；保留 raw.githubusercontent 备选 + 可选代理。
- **索引体积**：每次约 1MB(gzip)，可用 `Information.Timestamp` 缓存、按需刷新。

---

## 四、方案确认（2026-08-25 已获 Administrator 批准）
1. **执行方式**：同步阻塞 —— `POST /api/actors/sync-avatars` 请求内完成，返回统计。不新建后台任务/进度机制。
2. **删除范围**：仅删"演员已不在影片库"的头像文件；保留手动精品与索引无覆盖的文件。
3. **匹配策略**：精确比对 + NFKC 归一 + 中日异体字映射；未命中者跳过并计入统计，不强制。
4. **网络源**：默认 `cdn.jsdelivr.net/gh/gfriends/gfriends@master`，不加代理；保留 raw.githubusercontent 备选。

### 落地任务拆解（待实施）
- [ ] 后端新增 `ActorAvatarSyncService`：拉取 Filetree.json → 构建别名索引 → 匹配 → 下载保存为 `{Actor.Name}.jpg` → 清理孤儿文件 → 返回统计。
- [ ] 新增 `POST /api/actors/sync-avatars` 端点；新增设置项 `ActorAvatarRepoBaseUrl` / `ActorAvatarUseAIFix`（KV，无需改表）。
- [ ] 前端 SettingsViewer 的 Movie Library 卡片新增 "Update Avatars" 按钮，照抄 Start Scan 样板。
- [ ] 异体字映射表（首版覆盖 `澪` 等已发现差异）。
- [ ] 法律免责说明（gfriends 仅学术/非商业、版权归原主）。
