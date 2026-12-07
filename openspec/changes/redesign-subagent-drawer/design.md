# Design

## Decision

将右侧抽屉视为一个紧凑的任务工作台：头部负责“我正在看谁”，权限区负责“现在需要我做什么”，时间线负责“它刚刚做了什么”，底部负责“我还能做什么”。使用中性表面、细边界、语义状态色和固定操作区，避免大块彩色卡片堆叠。

## Layout

- Header：身份、任务摘要、状态、耗时、事件计数和关闭按钮。
- Permission：在时间线之前显示，长资源单行省略，审批按钮保持可见。
- Timeline：保留当前 bounded activity projection、SSE 更新和新活动入口。
- Footer：停止与打开完整会话动作固定在抽屉底部。

## Responsive and Accessibility

- 抽屉主体使用 `min-width: 0` 和可滚动活动区，避免长文本撑破布局。
- 关闭、审批、停止和打开完整会话保留现有语义按钮与可访问名称。
- 保持 reduced-motion 规则，不增加强制滚动或仅依赖 hover 的交互。
