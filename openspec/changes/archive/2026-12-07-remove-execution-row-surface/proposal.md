# Proposal

## Why

普通 Tool result 执行行仍使用面板背景和 hover 填充，导致消息流出现不必要的浅色卡片块，与主 Agent 的连续时间线层级不一致。现在需要把这类执行状态统一为轻量、全宽、无填充的过程行。

## What Changes

- 让普通执行行左右撑满可用消息宽度。
- 移除普通执行行的默认背景和 hover 背景，仅保留状态点、文字和详情层级。
- 保留模型尝试/重试行、工具结果内容、状态文本和详情展开行为。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 调整默认消息流执行行的视觉呈现契约。

## Impact

- 影响 `packages/nexum-chat-surface/src/styles.css` 及其样式契约测试。
- 不修改 Protocol、Server、SSE/REST 传输、事件投影或宿主回调。
