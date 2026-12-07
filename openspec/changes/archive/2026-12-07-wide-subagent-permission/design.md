# Design

## Context

ChatSurface 已在窄屏 `SubagentPanel` 中保存并展示 child 权限请求，但宽屏布局用 `SubagentRail` 与 `SubagentLiveDrawer` 替代该面板。当前抽屉只接收 child 目录项和实时活动日志，没有接收权限映射、审批忙碌状态、错误信息或审批回调，因此等待权限时只能显示状态文字和空白实时区域。

## Decisions

- 让宽屏抽屉复用现有 `subagentPermissions` 状态和 `replySubagentPermission` 回调，不复制审批逻辑。
- 抽屉只接收当前 child 的权限列表和当前 child 的 busy/error 状态，避免把完整目录对象或跨 child 状态传入组件。
- 在抽屉头部下方显示权限区域；实时活动区仍保留，方便用户理解 child 在等待什么。
- 审批成功后由现有回调清除请求并更新活动文案；失败时保留请求和按钮，显示可重试错误。
- 子代理权限列表读取失败不自动伪造权限请求；错误区域明确提示读取失败，实时事件仍可在后续请求到达时恢复状态。

## Interaction States

- pending：按钮可用，显示请求详情。
- submitting：当前 child 的三个按钮禁用，保留抽屉和请求详情。
- success：请求从列表移除，状态更新为审批中。
- failure：请求保留，显示错误并允许重试。
- empty：没有待审批请求时保持原有实时输出空状态。

## Verification

- 添加 ChatSurface 源码契约测试，验证 `SubagentLiveDrawer` 接收当前 child 权限、渲染三种决定按钮、阻止重复提交并提供失败重试入口。
- 运行 `cd packages/nexum-chat-surface && bun test && bun typecheck`。
- 运行根目录 `bun run check`，并执行 `openspec validate wide-subagent-permission --strict`。
