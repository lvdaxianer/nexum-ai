# Proposal

## Why

Nexum Craft 需要把 Nexum-AI 作为长期 Chat Runtime 使用，但当前 Prompt/Fork 重试、Runtime 重启、模型配置变化和 SSE 历史淘汰仍存在无法安全恢复或产生重复业务效果的边界。现在补齐这些 Runtime 契约，才能让上层只负责业务绑定，而不必猜测 Nexum 内部状态。

## What Changes

- 为 Prompt 和 Fork 增加持久化、可重放的幂等语义，明确相同请求和请求内容冲突时的结果。
- 为每个 Session 增加模型配置快照，使后续 Prompt、Continue 和 Recovery 使用固定模型配置，并记录可审计的模型变更。
- 重新定义 Permission/Question 在 Runtime 重启后的恢复状态和回复契约，避免 pending 交互静默失效。
- 为 SSE 增加 cursor 过期和事件 gap 的稳定信号，并提供状态/历史恢复所需的契约。
- 将聊天所需的 messages、continue、fork 和错误码契约稳定化，减少对 experimental API 的依赖。
- 验证 SQLite 与 PostgreSQL 下的执行恢复、事件回放、并发写入和多实例实时事件传递。
- 增加 Runtime 级目录边界校验，避免 Session 接受超出允许根目录的路径。

**BREAKING**：部分现有 experimental API 可能通过新版本化 stable API 替代；旧 experimental 路径在兼容窗口内保留。

## Capabilities

### New Capabilities

- `chat-runtime-idempotency`: Prompt 与 Fork 的持久化幂等、冲突检测和结果重放。
- `session-model-snapshot`: Session 模型配置快照、变更审计和恢复时模型一致性。
- `interaction-recovery`: Permission/Question 的持久化生命周期和 Runtime 重启恢复。
- `event-gap-recovery`: SSE cursor 过期、事件 gap 检测和状态/历史重建契约。

### Modified Capabilities

- `headless-session-fork`: Fork 需要持久化幂等和重复请求结果重放。
- `nexum-run-lifecycle`: Continue、Prompt 和终态事件需要受幂等请求约束。

## Impact

影响 `packages/nexum-protocol`、`packages/nexum-server`、`packages/nexum-client`、`packages/nexum-core`、`packages/nexum-application`、`packages/nexum-persistence`、SQLite/PostgreSQL persistence adapter 及其测试。

不包含 Nexum Craft 的 project/workspace/round binding、Bridge、浏览器鉴权、业务归档或用户租户权限；这些只作为 Runtime API 的调用前提和验收场景记录。
