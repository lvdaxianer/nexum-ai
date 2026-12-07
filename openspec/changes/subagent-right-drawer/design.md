# Design

## Decision

保留现有 `SubagentTranscriptModal` 的数据流和只读 transcript 渲染，将外层定位改为 ChatSurface 内的 absolute overlay，将 dialog 改为贴右侧的 full-height drawer。这样不再受 fixed 元素与 ChatSurface 容器裁剪的组合影响，也能保留主聊天内容作为上下文。

## Interaction

- 点击右侧 Subagent 行打开对应 child transcript drawer。
- drawer 内继续消费已加载的 child history 和同一条 SSE 观察流。
- 点击关闭按钮、Escape 或遮罩区域关闭 drawer；关闭后焦点返回触发按钮。
- drawer 内不提供输入框、发送按钮或概要尾巴。

## Responsive

- 宽容器：drawer 贴右侧，宽度限制在 `620px` 内。
- 窄容器：drawer 占满 ChatSurface，不产生横向溢出。
- transcript body 独立滚动，长命令和工具详情在 drawer 内换行或展开。
