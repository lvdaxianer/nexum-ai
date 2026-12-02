# Proposal

## Why

ChatSurface 的增量投影已经能够复用未变化的消息，但流式事件可能在同一浏览器帧内连续触发多次 Markdown DOM 更新和滚动布局读取。长回答或高频 token 到达时，这会增加主线程工作，并放大当前气泡及其后续内容的重排和重绘成本。

## What Changes

- 将同一浏览器帧内的流式聊天事件合并为一次有序投影更新。
- 将聊天区和思考区自动滚动请求合并为每帧最多一次。
- 在 Session 切换和组件卸载时取消待处理更新，防止旧事件污染新视图。
- 增加帧调度和取消语义的测试，不改变公开 API 与协议行为。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 流式消息更新 SHALL 在保持事件顺序和增量消息复用的前提下，避免同一浏览器帧内重复刷新聊天 DOM 和自动滚动。

## Impact

- 影响 `packages/nexum-chat-surface/src/chat-surface.tsx` 及其测试。
- 不增加运行时依赖，不修改 Protocol、Adapter、公共组件 API 或发布入口。
- 发布包仍需通过现有构建、外部 consumer 和类型验证。
