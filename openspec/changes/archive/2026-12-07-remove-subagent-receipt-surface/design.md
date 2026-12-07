# Design

## Decision

将子代理收据作为主 Agent 时间线中的状态行处理，而不是独立卡片。保留点击按钮语义和状态点，使用标题、摘要、状态颜色与间距建立层级。

## Scope

- 仅修改 `.nexum-chat-subagent-receipt` 的背景、宽度和 hover 样式。
- 不改变收据 DOM、点击回调、状态投影或右侧 Subagents 栏。
- 权限资源使用单行省略并通过 `title` 保留完整命令提示，避免长命令挤出审批动作。
