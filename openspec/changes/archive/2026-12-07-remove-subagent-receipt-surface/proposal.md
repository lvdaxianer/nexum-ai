# Proposal

## Why

主消息流中的子代理收据仍然使用浅色卡片背景，导致多个子代理任务被切割成独立白块，与主 Agent 的连续时间线风格不一致。需要让收据只表达状态和层级，不再依赖填充色制造卡片感。

## What Changes

- 让主消息流中的子代理收据占满可用宽度。
- 移除子代理收据默认背景和 hover 背景。
- 保留收据的点击入口、状态点、任务标题、摘要和状态文本。
- 将权限请求中的长命令限制为单行省略显示，确保审批按钮始终可见。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 调整子代理收据的默认视觉呈现。

## Impact

- 影响 `packages/nexum-chat-surface/src/styles.css` 和样式契约测试。
- 不修改子代理事件、实时传输、右侧 Subagents 栏或点击行为。
