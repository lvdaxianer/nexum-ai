# Proposal

## Why

当 Runtime 仅保留最近事件历史时，ChatSurface 可能从过期的 `afterSequence` 重新连接并收到较大的事件序号。当前链路会把 gap 当作普通断线，既不重建 state/messages，也可能持续重连，使已完成 Session 仍显示“正在思考”。

## What Changes

- 为 ChatSurface 适配器补充可选的 gap 恢复回调透传能力，并保持没有回调的旧调用方兼容。
- 明确恢复游标表示快照已覆盖的最高事件序号；恢复后重新从该游标建立 SSE，避免重复消费和跳过未消费事件。
- 将 `transport.connected` 的 `sequence=0` 作为传输控制事件处理，不参与业务事件序号校验和游标推进。
- ChatSurface 在单个 Session 生命周期内最多执行一次 state/messages 恢复，恢复后同步状态、历史消息、权限、问题、执行状态和事件游标。
- 已完成、失败或取消的 Session 在恢复后停止 loading/thinking 和重连；恢复失败展示明确且可重试的错误状态。
- 约束 AbortController、恢复任务和重连任务，确保同一 Session 同时最多存在一个 SSE 连接。
- 增加连续事件、gap 恢复、终态恢复、重复/丢失事件、sequence=0、断线重连、恢复失败和旧调用方兼容测试。

## Capabilities

### New Capabilities

- `chat-event-gap-recovery`: 覆盖 Nexum 事件序号 gap 的快照恢复、游标语义、终态处理和有界重连行为。

### Modified Capabilities

无。

## Impact

- 影响 `packages/nexum-client`、`packages/nexum-surface-adapter` 和 `packages/nexum-chat-surface` 的事件订阅契约及 UI 生命周期。
- 不修改 Nexum Server、宿主项目业务代码或 HTTP 路由；只扩展客户端适配器的可选订阅参数。
- 需要更新 client、surface-adapter、ChatSurface 的单元测试及相关 i18n 错误文案。
