# Proposal

## Why

ChatSurface 在发送消息后遇到事件序号间隙或重连恢复时，会用有限分页的历史快照替换当前消息列表。工具调用较多时，最近一页历史可能不包含刚发送的用户消息，导致页面只剩 Agent 回复和工具记录。该问题直接违反“提交后用户 Prompt 必须持续可见”的既有聊天 Surface 契约，需要立即修复。

## What Changes

- 修改事件恢复时的消息 reconciliation，保留已经渲染但尚未进入当前历史页的用户 Prompt。
- 保持权威历史消息和 pending Permission/Question 的恢复行为，避免恢复后产生重复用户气泡。
- 添加覆盖分页历史缺少用户 Prompt 的恢复回归测试。
- 不修改 Protocol、Server、公开 API 或历史分页参数。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `chat-surface`: 事件恢复和异步状态更新不得移除已提交且已经显示的用户 Prompt。

## Impact

- 代码：`packages/nexum-chat-surface/src/chat-surface.tsx`。
- 测试：`packages/nexum-chat-surface/test/event-recovery.test.ts`，必要时补充投影测试。
- API 与依赖：无公开协议、Server 路由或运行时依赖变化。
