# Proposal

## Why

当前父 Session 依赖模型主动调用 `subagent_collect` 才能获得子代理结果；同时主运行循环和子代理协调器可能分别分配父 Session 事件序号，导致事件乱序或 gap。结果是子代理工具已经执行完成，但父 Agent、事件流和 UI 仍可能停留在执行中。现在需要把子代理完成通知、结果兜底读取、事件序号和终态收敛放到同一套可靠生命周期中。

## What Changes

- 统一同一 Session 的事件序号分配和事件持久化/广播顺序，避免并发发布制造重复序号、乱序或 gap。
- 子代理完成、失败、取消或超时后，由 Runtime 持久化结果并自动通知父 Session；父 Agent 空闲时排队，运行中时在安全边界接收通知。
- 保留 `subagent_collect` 作为幂等的结果读取和恢复兜底，不再要求模型在每次正常委派后必须调用它。
- 事件 gap 恢复后使用权威 Session 状态和消息重建客户端投影，并正确收敛父运行、子代理目录和 UI 状态。
- 更新工具描述、事件关联字段和测试，覆盖并发、断线、重复通知、失败、取消、重启恢复和结果补读。

## Capabilities

### New Capabilities

<!-- 本变更修改现有运行时契约，不新增独立能力。 -->

### Modified Capabilities

- `subagent-runtime`: 子代理完成结果自动通知父 Session，`collect` 成为幂等兜底，并保持父子生命周期隔离。
- `session-transport-recovery`: 事件序号必须连续可恢复，gap 后从权威状态重建而不是遗留运行中状态。
- `nexum-run-lifecycle`: 子代理通知、工具终态和父运行终态必须按统一顺序持久化和收敛。

## Impact

- 影响 `packages/nexum-persistence` 的事件写入与序号分配、`packages/nexum-core` 的运行循环和子代理协调器、`packages/nexum-application` 的工具契约、`packages/nexum-client` 的事件恢复，以及 `packages/nexum-chat-surface` 的运行状态投影。
- 不改变现有外部 HTTP 路径；如果实现需要修改公开 Protocol 或 Server `HttpApi`，必须在 `packages/client` 执行 `bun run generate`。
- 需要新增 Core、Application、Client 和 Chat Surface 的并发、恢复和 UI 状态测试。
