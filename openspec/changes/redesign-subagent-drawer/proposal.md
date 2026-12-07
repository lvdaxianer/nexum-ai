# Proposal

## Why

当前右侧子代理抽屉虽然能展示实时活动和权限操作，但标题、状态、权限和底部动作缺少明确分区，整体更像临时弹层，不像 Codex 的任务工作台。需要在不改变实时数据和操作行为的前提下，重新建立抽屉的信息层级和固定操作区。

## What Changes

- 重塑抽屉头部：展示子代理身份、任务摘要、状态、耗时和活动数量。
- 将权限审批设计为高优先级、可快速扫描的操作区。
- 将实时活动区整理为连续时间线，并保留滚动恢复入口。
- 将停止运行和打开完整会话固定在底部操作区。
- 优化窄屏抽屉/内联面板的可用空间和触控尺寸。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 重塑子代理实时工作台的视觉层级和操作布局。

## Impact

- 影响 `packages/nexum-chat-surface/src/chat-surface.tsx`、`src/styles.css` 和 `src/i18n.ts`。
- 不修改 REST/SSE 传输、事件投影、权限 API 或宿主回调。
