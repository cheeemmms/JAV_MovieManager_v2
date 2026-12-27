# AGENTS.md

本文件是本仓库所有 AI Agent 的共享工作指南（工具无关：OpenCode / Codex / Trae / WorkBuddy / Cursor 等均应先读本文件）。开始实现或审查前，还必须读取本次任务关联的 GitHub Issue 任务契约。

## 工作原则

- **Ask before deciding（先问再定）**：遇到不确定的产品/设计决策或架构取舍时，先停下并询问维护者（或在 Issue 中确认），不要自行假设。
- **Scope limitation（范围限制）**：只修改任务契约允许的目录/文件，不顺手重构、不修改未提及的公共模块。
- **No compatibility code（不写兼容代码）**：除非明确要求，不写向后兼容 shim、polyfill 或对废弃模式的兼容代码。
- **No new APIs（不擅自新增契约）**：未经任务契约/维护者明确批准，不新增后端 API 端点、前端路由或数据库结构变更。
- **任务契约优先**：没有可读的任务契约（目标 / 允许修改范围 / 禁止范围 / 验收标准），或契约与代码现状冲突时，停止动手并反馈。

## 环境 / Shell

- 项目面向 Windows 10/11 x64。
- 在 Windows 上执行 PowerShell 时使用 **PowerShell 7 (`pwsh`)**，不要调用旧版 `powershell.exe`；优先使用 PowerShell 7 语法。
- 脚本中避免依赖 bash 专有语法；README 示例中的 bash 命令在 Windows 下请转换为等价 pwsh 命令。

## 项目

JAV MovieManager v2 — 本地媒体管理器。Monorepo：

- `jav-manager-api/`：.NET 9 + EF Core 9 + SQLite Web API；包含内置 Python 刮削管线 `Scraper/Engine/engine.py`、vendored `Scraper/JavSP/**` 及便携运行时 `Scraper/Runtime/python`（由 `Scraper/prepare-runtime.ps1` 准备）。
- `jav-manager-web/`：React 19 + TypeScript 6 + Vite 8 + Tailwind CSS v4 + shadcn/ui。
- `jav-manager-tray/`：WPF 系统托盘应用。
- `memory-bank/`：现有设计与状态文档（见下方懒加载表）。

## 开发命令

```powershell
# 后端（.NET 9）
cd jav-manager-api
dotnet run          # API: http://localhost:5000
dotnet build        # 编译检查

# 前端（Node 24）
cd jav-manager-web
npm ci
npm run dev         # Vite dev: http://localhost:5173（代理 /api、/images 到 5000）
npm run lint        # ESLint
npm run build       # tsc -b && vite build
```

- 当前没有自动化测试基础设施；提交前必须本地跑通 `npm run lint`、`npm run build`、`dotnet build`，行为变更需提供人工验证步骤。
- 格式化由 `.editorconfig` + `.gitattributes` 统一（UTF-8、LF；前端 2 空格、C# 4 空格）；前端不使用 Prettier。

## 协作流程与任务契约

### 任务契约在哪里

- **唯一事实源是 GitHub Issue**，由 `.github/ISSUE_TEMPLATE/task_contract.yml` 生成，固定字段：目标、允许修改的目录/文件、禁止修改的范围、验收标准与验证命令、补充上下文。
- 所有 PR 必须关联 Issue：PR 描述包含 `Closes #<编号>`，并在 `## 任务契约` 区块复制契约摘要（目标 / 允许修改 / 禁止修改 / 验收情况）。CI 的 `Task contract` 检查会验证 `Closes #N`。
- 因此任何一方 LLM 只需要拿到编号即可第一时间读取完整契约：
  - 实施前：`gh issue view <N> --comments`
  - 审查前：`gh pr view <N> --json title,body,files` + `gh issue view <N> --comments` + `gh pr diff <N>`

### 实施 Agent 流程

1. 读取 `AGENTS.md`、关联 Issue 的完整任务契约，以及按需读取相关 `memory-bank/` 文档。
2. 从最新 `main` 切短命分支（`feat/`、`fix/`、`docs/`、`refactor/`、`chore/`），只允许修改契约列出的路径。
3. 如任务需要越界、新增依赖、升级版本、修改 API/数据库结构、触碰 vendored `Scraper/JavSP/**`，先停下在 Issue 中说明并等待批准。
4. 完成后运行验证命令，准备人工验收步骤；提交信息遵循 Conventional Commits（`feat` / `fix` / `docs` / `refactor` / `perf` / `test` / `build` / `ci` / `chore`）。
5. push 功能分支并创建 PR（使用模板），禁止直接 push `main`、禁止 force push 或删除共享分支。
6. 同步更新现有 `memory-bank/` 文档使其与代码一致；**不要新增 `memory-bank/` 文件或额外条目**。

### 审查 Agent 流程

- 以 Reviewer 身份检查 PR 前，先读取关联 Issue 契约和 PR 描述，再执行 `gh pr diff <N>`。
- 重点核对：是否超出允许修改范围；是否删除/破坏了原有功能；是否新增依赖或改动 lockfile；是否违反 API 契约或遗漏数据库变更处理；是否泄露本地路径、数据库、密钥、个人媒体信息；相关现有文档是否同步更新。
- 输出具体问题（文件 + 行号 + 原因）。机器检查（CI 绿灯）不能替代人工行为验收：人类只核对功能是否按验收标准运行、`Files changed` 是否有不该动的文件、文档是否同步。

## 硬性禁止

- 不直接 push `main`；不绕过 PR / CI / Review。
- 不提交 `.db`、`.env`、证书/密钥、Token、媒体文件、日志、本地临时文件或含个人路径/媒体库信息的截图。
- 不把 Agent 过程产物（可行性/勘察报告、执行计划、临时脚本与日志）留在工作区根目录或提交入库；过程结论写入 Issue/PR 评论或现有 `memory-bank/` 文档，临时文件放系统临时目录并及时清理。
- 不升级或新增依赖、不改 lockfile，除非任务契约明确允许。
- 不擅自修改 `jav-manager-api/Scraper/JavSP/**` 等 vendored 第三方代码。
- 不改已合入的旧 migration；数据库结构变更需先批准并遵循现有初始化/迁移方式。
- 不新增 `memory-bank/` 文件或条目；只同步维护现有文档。

## 关键约定

- **API_BASE**：始终从 `@/lib/constants` 导入，不硬编码。
- **Movie PK**：`ImdbId`（字符串，如 `ABCD-123`），不是数字主键。
- **状态管理**：UI 状态放 Zustand stores，服务端数据放 TanStack Query，不混用。
- **路径别名**：`@/` → `src/`。
- **数据库**：初始化在 `Infrastructure/DatabaseInitializer.cs`（`EnsureCreated()` + 幂等 SQL 补丁）；`Migrations/` 目前只有 `InitialCreate`。结构变更必须先确认，保持模型、初始化 SQL/迁移一致，禁止手改 SQLite 文件。
- **端口与服务**：API 5000、Vite dev 5173；生产模式 API 托管 `wwwroot`。`appsettings.json` 当前 `RemoteAccess.Enabled=true`：HTTPS:5000 + HTTP:5001（媒体，兼容 Android Chrome 证书）+ Token 认证（`X-Auth-Token` header + `?token=` query 双通道）。媒体 URL 必须使用 `getMediaUrl()`。
- **后端结构**：Controllers → Services → EF Core → SQLite。关键服务：`MovieService`（批量 upsert + 筛选）、`FileScannerService`（NFO 扫描）、`ScrapeService`、`PreviewThumbnailService`（FFmpeg 雪碧图）、`XmlProcessor`（NFO 解析，单例）。
- **前端结构**：Zustand stores（`filterStore`、`themeStore`、`playerStore`、`shuffleStore`）、TanStack Query hooks 在 `services/`、shadcn/ui 在 `components/ui/`、ArtPlayer 5.4 在 `components/player/`；统一用 `fetchJson`、`getMediaUrl()`、`@/lib/storage`。
- **Movie 导入流程**：NFO 扫描 → `XmlProcessor` → `MovieService` upsert → 同目录 poster/fanart。IMDb ID 正则：`[A-Z]{4}-\d{3,}`（兼容规则见 memory-bank）。

## Memory Bank（懒加载，只维护现有文件）

设计文档在 `memory-bank/`。**不要预先通读全部文件** —— 只在任务匹配时读取对应文件。允许随代码同步更新现有文档内容，但**不新增文件或条目**。

| 需要了解…… | 读取此文件 |
|---|---|
| 数据库结构、API 端点、目录结构 | `memory-bank/architecture.md` |
| 依赖版本、技术栈 | `memory-bank/tech-stack.md` |
| 当前 Bug / 待办问题 | `memory-bank/issues.md` |
| 规划与功能规格模板 | `memory-bank/Maintenance/plans.md` |
| 项目历史、既往决策、疑难 Bug | `memory-bank/Maintenance/changelog.md` |

**通用规则**：简单任务（修 Bug、小功能）直接按代码库现状实现；需要架构上下文、版本信息或历史先例时再查 memory-bank。
