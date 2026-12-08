# Proposal

## Why

父 Session 在超时或失败时可能已经进入终态，但仍有子代理保持运行或等待权限，导致运行记录与页面状态分裂。与此同时，ChatSurface 将事件流 gap 恢复失败误判为业务失败，页面会停留在旧的“执行中”投影，无法可靠同步真实 Session 状态。

## What Changes

- 父 Session 进入 `failed`、`cancelled` 或其他终态前，统一取消并收敛仍活动的直接子代理。
- 为父终态触发的子代理取消保留稳定原因和终态事件，避免出现父失败、子代理仍运行的孤儿状态。
- ChatSurface 将事件同步错误与业务 Session 终态分离，不再因 SSE gap 恢复失败伪造 `failed` 状态。
- 事件 gap 或页面重连后，使用 state、messages、pending interactions 和子代理目录快照重建页面状态，并从快照游标继续订阅。
- 为状态同步失败保留明确的人工重试入口，且重试不会重复执行已完成的工具或 Prompt。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `headless-session-control`: 父 Session 终态、子代理收敛、事件恢复和 Session 列表状态同步必须保持一致。
- `chat-surface`: 事件 gap 恢复失败不得伪造业务终态，恢复必须以 state/messages 快照重建可见和可交互状态。
- `subagent-runtime`: 父 Session 终态时直接子代理必须进入可观察的取消终态并停止活动执行。

## Impact

- 影响 `packages/nexum-core` 的 Coding Loop 终态处理和子代理收敛。
- 影响 `packages/nexum-chat-surface` 的事件恢复、状态重建和错误交互。
- 影响 Core、ChatSurface 和子代理相关测试；不新增公开 HTTP 路由，不修改 Protocol 或生成客户端文件。
