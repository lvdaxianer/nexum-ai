# Proposal

## Why

当用户删除父 Session 时，父 Session 的子代理可能仍处于运行或等待权限状态，当前删除接口会安全地拒绝请求，但页面只能提示失败，用户无法在同一操作中停止这些子 Session 并完成清理。需要把“停止子 Session 后删除”变成一个明确、可恢复的用户流程。

## What Changes

- 删除冲突时，页面识别父 Session 树中的活动子 Session，并展示“停止并删除全部”的二次确认。
- 用户确认后，页面逐个请求停止活动子 Session，等待它们进入终态，再重试父 Session 删除。
- 停止或删除任一步骤失败、超时或网络中断时，保留父 Session 和删除上下文，展示可理解且可重试的错误。
- 删除成功后继续沿用现有列表更新、工作目录保留和全局模型配置保留语义。
- 不新增强制删除 API，不绕过服务端的活动执行保护。

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `headless-session-control`: 删除冲突时支持明确确认停止活动子 Session，只有全部停止后才继续删除，并在失败时保留数据和重试能力。

## Impact

- 影响 `packages/nexum-test/src/main.tsx` 的 Session 删除交互和测试。
- 复用现有 `subagent.list`、`subagent.cancel` 与 `session.delete` 接口，不改变公共 HTTP API 或 PostgreSQL 删除事务。
- 不删除工作目录，不修改用户现有工作区文件。
