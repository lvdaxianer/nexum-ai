# Proposal

## Why

消息流中的模型尝试与重试记录属于过程状态，不是可展开的结果卡片。当前浅色背景、固定最大宽度和悬浮变色让这类状态行显得割裂，也削弱了 Agent 正文的连续阅读体验。

## What Changes

- 将 `Model attempt` 与 `Model retry` 执行行调整为透明、占满消息内容区宽度的平面行。
- 移除这两类过程状态行的悬浮背景色变化，保留状态圆点、标题、内容和终态文本。
- 工具结果、权限请求、问题请求及上下文记录继续使用现有执行卡片样式。
- 不改变事件投影、状态结算、详情展开或其他运行时行为。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `chat-surface`: 调整 ChatSurface 默认消息流中模型尝试与重试过程行的视觉呈现，使其透明、全宽且悬浮不变色。

## Impact

- 修改 `packages/nexum-chat-surface/src/chat-surface.tsx` 的执行行语义 class。
- 修改 `packages/nexum-chat-surface/src/styles.css` 的过程状态行布局与悬浮样式。
- 不涉及 Protocol、Server、Client API、依赖或持久化数据。
