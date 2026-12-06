# ChatSurface Nexum 事件序号 gap 恢复设计

## 背景

Runtime 只保留最近一段事件历史时，ChatSurface 可能带着过期的事件游标重新连接，并直接收到较大的业务 sequence。当前 client 已有 `onGap` 扩展点，但 surface adapter 没有透传，ChatSurface 也没有通过 state/messages 重建 Session，因此 UI 可能永久停留在 thinking/loading 并持续重连。

## 设计

恢复回调返回 state/messages 快照已经覆盖的最高 sequence。client 收到 gap 后暂停当前事件交付，使用该高水位重新建立 SSE；触发 gap 的事件如果已包含在快照中不会重复交付，快照之后的事件仍会按 sequence 顺序交付。 `transport.connected` 的 sequence=0 仅是传输控制事件，不参与业务游标推进。

ChatProtocolAdapter 只透传可选的 `onGap`，不把 UI 状态重建逻辑放进协议适配层。ChatSurface 在单个 Session 生命周期内最多执行一次恢复，加载最新 state 和 history 后重建消息、权限、问题、Session 状态、执行状态与游标。恢复到 completed/failed/cancelled 时停止 thinking/loading 与重连；恢复失败进入 failed 和可重试错误状态。主 SSE、恢复任务和重连 timer 由同一生命周期协调，确保不会并发建立连接。

## 边界与验证

测试覆盖连续消费、sequence=111 gap、快照终态、恢复后无重复/无丢失、sequence=0、断线单连接重连、恢复失败可重试，以及没有 `onGap` 的旧调用方。修改只涉及 nexum-ai 的 client、surface-adapter、ChatSurface、测试与文案，不修改宿主项目业务代码或服务端路由。
