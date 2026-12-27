## 变更说明

<!-- 这个 PR 做了什么、为什么这么做 -->

## 关联 Issue

<!-- 必填：合并后自动关闭对应 Issue，例如 Closes #12（CI 的 Task contract 检查会校验） -->

Closes #

## 任务契约

<!-- 从关联 Issue 复制契约摘要，让 Reviewer 的 LLM 无需人工转述即可第一时间核对 -->

- **目标**：
- **允许修改**：
- **禁止修改**：
- **验收标准与验证结果**：

## 检查清单

- [ ] 已读取 `AGENTS.md` 与关联 Issue 的完整任务契约
- [ ] 只修改了任务契约允许的目录/文件，未越界
- [ ] 已同步最新 `main`，冲突已在本地解决
- [ ] 本地通过 `npm run lint`、`npm run build`（`jav-manager-web/`）和 `dotnet build`（`jav-manager-api/`）
- [ ] 没有提交 `.env`、密钥、数据库、构建产物、日志或本地临时文件
- [ ] 未擅自新增/升级依赖或修改 lockfile；未改动 vendored `JavSP`（除非契约允许）
- [ ] 涉及数据库结构变更时已获得批准并处理初始化/迁移
- [ ] 已同步现有 `memory-bank/` 文档，未新增记忆库文件或条目
- [ ] 涉及行为变更时已附人工验证步骤与结果
- [ ] 需要另一位维护者 Review（至少 1 个 Approve）后再 Squash and merge
