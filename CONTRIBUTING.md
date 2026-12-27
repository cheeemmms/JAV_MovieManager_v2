# 协作指南（Contributing）

面向项目维护者的最小协作流程，目标是**用最低沟通成本防止互相覆盖代码、保持 `main` 随时可运行**。

## 1. 分支规范

- `main` 为受保护分支：**禁止直接 push**，只能通过 Pull Request 合入（需要至少 1 个 Approve，且 CI 通过）。
- 每次开发新功能或修 Bug，从最新 `main` 切出短命分支，合并后自动删除：

| 分支前缀 | 用途 | 示例 |
|---|---|---|
| `feat/` | 新功能 | `feat/actor-filter` |
| `fix/` | Bug 修复 | `fix/path-error` |
| `docs/` | 文档与记忆库同步 | `docs/readme-update` |
| `refactor/` | 重构 | `refactor/split-services` |
| `chore/` | 构建、CI、依赖等杂项 | `chore/ci-setup` |

## 2. 日常循环

```bash
# 0. 先建/读取任务契约 Issue（编号记为 N），Agent 执行 gh issue view N --comments
# 1. 拉最新主分支
git checkout main
git pull

# 2. 建功能分支
git checkout -b feat/xxx

# 3. 小步提交（建议拆成几个有意义的 commit）
git add .
git commit -m "feat: ..."

# 4. 推送并提 PR（描述含 Closes #N 与任务契约摘要）
git push -u origin feat/xxx

# 5. 对方 Code Review + CI 绿灯后，点击 Squash and merge，分支自动删除
```

每天开始写代码前先同步一次 `main`（`git fetch origin && git rebase origin/main` 或 `git merge origin/main`），越早处理冲突代价越小。

## 3. 提交信息：Conventional Commits

格式：`<type>(<optional scope>): <subject>`

- 允许的 `type`：`feat`、`fix`、`docs`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`。
- 不随意发明类型（例如用 `i18n:` 的项目请统一归到 `feat:`/`chore:`，或先在 Issue 里讨论）。
- 示例：`fix(scraper): 导入前注入代理并保留真实 argv`
- PR 统一使用 **Squash and merge**，把 `fix typo`、`test` 等零碎提交压成一条干净记录。

## 4. Issue、任务契约与 PR

- 每个任务先开 Issue，使用 **任务契约** 模板（`.github/ISSUE_TEMPLATE/task_contract.yml`），固定包含：目标、允许修改的目录/文件、禁止修改的范围、验收标准与验证命令、补充上下文；在右侧指定 Assignee。该 Issue 是双方 Agent 的唯一契约来源。
- PR 描述必须写 `Closes #12`（CI 的 `Task contract` 检查会强制校验）并在「任务契约」区块复制契约摘要，合并后 Issue 自动关闭。
- **让 LLM 第一时间拿到契约**：
  - 派活时只需要把 Issue 编号发给对方 LLM（或直接指向 Issue URL）。
  - 实施 Agent 动手前执行 `gh issue view <N> --comments`。
  - 审查 Agent 拿到 PR 编号后执行 `gh pr view <N> --json title,body,files`、`gh issue view <N> --comments`、`gh pr diff <N>`，即可同时看到契约与改动。
  - 具体实施/审查步骤见根目录 `AGENTS.md`。
- PR 使用仓库自带的模板，确认检查清单；至少一位其他维护者 Review 通过后再合并。

## 5. 本地开发与代码检查

```bash
# 前端（Node 24）
cd jav-manager-web
npm ci
npm run dev        # http://localhost:5173
npm run lint       # ESLint
npm run build      # tsc -b && vite build

# 后端（.NET 9）
cd jav-manager-api
dotnet run         # http://localhost:5000
dotnet build       # 编译检查
```

- 格式化：由 `.editorconfig` + `.gitattributes` 统一（UTF-8、LF 换行、前端 2 空格、C# 4 空格），前端不引入 Prettier，静态检查用 ESLint。
- 无自动化单元测试：提交前请自行跑完上面的 lint / build，并做必要的手动验证。
- CI（`.github/workflows/ci.yml`）会在 PR 和 push 到 `main` 时自动运行前端 lint + build 和后端 build；PR 还会运行 `Task contract` 检查，要求描述包含 `Closes #<Issue编号>`。

## 6. 配置与密钥

- 项目配置在 `jav-manager-api/appsettings.json`（不使用 `.env` 文件）。
- `RemoteAccess:CertificatePassword` 等敏感值保持留空，**不要提交任何证书、密钥、数据库文件**。
- `.gitignore` 已忽略 `node_modules/`、`dist/`、`bin/`、`obj/`、`publish/`、`*.db`、日志等；提交前用 `git status` 确认没有误提交本地临时文件。
- AI 协作规范见根目录 `AGENTS.md`。现有 `memory-bank/` 文档随代码同步维护，但**不新增文件或条目**。

## 7. 数据库结构变更

- 未经任务契约/维护者批准，不修改数据库结构。
- 数据库初始化在 `jav-manager-api/Infrastructure/DatabaseInitializer.cs`（`EnsureCreated()` + 幂等 SQL 补丁），`Migrations/` 目前只有 `InitialCreate`；结构变更须保持模型与初始化/迁移一致，不手改 SQLite 文件。
