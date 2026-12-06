# Tasks

## 1. 事件流恢复与 ChatSurface 生命周期

- [x] 1.1 先在 client、surface-adapter 和 ChatSurface 测试中覆盖连续消费、sequence=111 gap 恢复、快照终态、恢复后无重复/无丢失、sequence=0、单连接重连、恢复失败可重试和无 `onGap` 兼容，再实现并验证 gap 恢复游标协议、adapter 回调透传、ChatSurface 快照重建与有界连接管理；同时补充中英文/日文恢复失败文案，并通过受影响包测试与 typecheck。

## Workflow follow-up

- 运行 `openspec validate chat-surface-event-gap-recovery --strict`。
- 完成 broader verification、plan-implementation consistency audit、code-review-spec、frontend interaction review 和 per-task audit。
- 标记本任务完成，按项目提交规范提交并合并回 `develop`。
- 完成最终审计后归档 OpenSpec change，并验证集成分支包含全部变更。
