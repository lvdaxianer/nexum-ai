# Proposal

## Why

当前子代理区域已经通过 child Session 的 SSE 接收实时事件，但窗口只呈现压缩后的活动尾巴，和主 Agent 的消息流视觉语言不一致，用户难以判断子代理正在思考、调用工具还是产出结果。现在需要把它提升为可扫描、可暂停、可继续查看的实时工作台，同时保持现有 REST/SSE 协议不变。

## What Changes

- 将宽屏子代理抽屉与窄屏子代理面板调整为主 Agent 风格的实时消息时间线。
- 为模型尝试、思考、工具调用、工具结果、权限请求和文本输出提供稳定的事件层级与状态视觉。
- 增强抽屉头部，展示子代理名称、任务预览、运行状态、实时标识和耗时。
- 增加用户滚动后的“有新活动”提示，避免实时事件强制夺回滚动位置。
- 保留“打开完整会话”入口；当前窗口继续展示实时摘要，不替代完整 child Session transcript。
- 保持现有 SSE 订阅、事件游标、重连、权限回复和最终结果 API 不变。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 子代理实时窗口的视觉层级、事件摘要和滚动交互发生变化。

## Impact

- 修改 `packages/nexum-chat-surface/src/chat-surface.tsx` 的子代理事件投影与实时窗口渲染。
- 修改 `packages/nexum-chat-surface/src/styles.css` 的抽屉、时间线和响应式状态样式。
- 修改 `packages/nexum-chat-surface/src/i18n.ts` 增加实时活动和新消息提示文案。
- 增加 ChatSurface 的源级契约测试与投影行为测试；不修改 Protocol、Server 或 Client API。
