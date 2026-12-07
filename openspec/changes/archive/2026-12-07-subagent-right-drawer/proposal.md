# Proposal

## Why

当前 child transcript 使用居中 modal 展示，但 ChatSurface 的容器裁剪会把视口居中的弹框左侧截掉。用户需要在当前聊天区域右侧看到一个可关闭的 Subagent SSE 过程抽屉。

## What Changes

- 将 child transcript 从居中 modal 调整为 ChatSurface 内部右侧抽屉。
- 抽屉完整显示标题、状态、关闭按钮和 child Session 的真实 SSE 交互过程。
- 抽屉保留右对齐用户任务、左对齐 Subagent 过程、无背景卡片和只读行为。
- 抽屉支持遮罩点击、Escape、关闭按钮和焦点恢复，不改变 child SSE 连接生命周期。

## Scope

- 只修改 `packages/nexum-chat-surface` 的渲染、样式、测试和文档。
- 不修改 Protocol、Server 或 Adapter API。
