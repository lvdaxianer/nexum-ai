# Proposal

## Why

当前聊天正文和执行状态在宽屏工作台中占用的视觉体量偏大，消息密度不足，长回复需要更多滚动。现在已有稳定的消息流层级，只需收紧正文与过程状态的字号和行高即可改善扫描效率。

## What Changes

- 将桌面端聊天正文与用户气泡字号从 14px 调整为 13px。
- 将执行状态行字号从 12.5px 调整为 12px。
- 将正文行高略微收紧，减少长回复的垂直占用。
- 保持标题、状态元数据、Composer 控件和移动端正文的现有可读性尺寸。
- 不改变颜色、消息结构、事件投影或交互行为。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `chat-surface`: 调整默认消息流的桌面端字体层级与密度，同时保持移动端正文和交互控件的可读性边界。

## Impact

- 修改 `packages/nexum-chat-surface/src/styles.css` 的聊天字号变量、正文行高和执行行字号。
- 增加样式契约测试，覆盖桌面端缩放与移动端保护规则。
- 不涉及 Protocol、Server、Client API、依赖或数据存储。
