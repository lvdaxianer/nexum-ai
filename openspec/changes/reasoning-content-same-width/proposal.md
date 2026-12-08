# Proposal

## Why

长思考内容目前被独立的窄宽度限制，换行明显早于正文，降低了阅读连续性，
也让主 Agent 与 Subagent transcript 的内容轨道不一致。用户希望思考过程像
正文一样自然使用可用宽度，同时保持现有平面样式和折叠交互。

## What Changes

- 取消主 ChatSurface 思考容器的额外水平宽度上限。
- 取消 Subagent transcript 思考容器的额外水平宽度上限。
- 保持思考折叠、流式尾部跟随、字号、颜色、引用线和垂直保护不变。
- 增加 CSS 回归测试，防止任一思考展示路径重新引入窄宽度限制。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `chat-surface`: 思考过程 SHALL 与正文使用同一可用内容宽度。

## Impact

- 影响 `packages/nexum-chat-surface/src/styles.css` 和对应 CSS 测试。
- 不改变 Protocol、HTTP API、Session 数据、事件流或运行时依赖。
