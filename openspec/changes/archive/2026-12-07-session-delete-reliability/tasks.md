# Tasks

## 1. PostgreSQL Session 删除可靠性

- [x] 1.1 在 `packages/nexum-persistence-postgres` 为原子删除先写失败测试，验证事务级锁等待上限、Session 根记录优先删除和无外键记录清理；实现最小修复并核对 `packages/nexum-test/src/main.tsx` 删除失败路径在成功响应前不移除列表、失败后恢复可操作状态；通过 PostgreSQL 删除测试、Core/Server Session 生命周期测试、受影响包类型检查和仓库级 `bun run check` 验证。

## Workflow follow-up

- 完成代码审查、逐任务审计和提交门禁后，归档本 OpenSpec change。
- 将任务分支以 `--no-ff` 合并回 `develop`，验证 ancestry、集成分支状态和 worktree closure。
