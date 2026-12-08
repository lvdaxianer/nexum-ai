# Proposal

## Why

子代理触发权限请求后，详情抽屉只显示“等待处理”的过程记录，用户看不到可操作的审批按钮，导致子代理被永久卡在等待权限状态。主 Session 已有完整的权限决策流程，本次修复需要让子代理详情使用同等可达、可恢复的审批路径。

## What Changes

- 在子代理详情抽屉中稳定展示当前 child 的权限请求、操作、资源和原因。
- 提供「允许一次」「始终允许」「拒绝」三个决策按钮，并在请求处理中阻止重复提交。
- 同时支持打开详情时读取 pending 权限，以及实时接收 `subagent.permission.requested` / `subagent.permission.resolved` 事件。
- 成功决策后移除对应请求并刷新 child 状态；失败时保留请求并显示可重试错误。
- 增加覆盖初始加载、实时事件、三种决策和失败恢复的回归测试。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 子代理权限等待状态必须在宽屏详情抽屉中提供完整、可达的三种审批决策。

## Impact

- 影响 `packages/nexum-chat-surface/src/chat-surface.tsx`、`styles.css` 和其测试。
- 复用现有 `ChatProtocolAdapter.listSubagentPermissions` 与 `replySubagentPermission`，不新增或修改 Protocol、Server、Client HTTP 契约。
- 不改变默认权限策略，不扩大任何默认授权范围。
