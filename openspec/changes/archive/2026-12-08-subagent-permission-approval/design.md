# Design

## Decision

以 `subagentPermissions` 作为唯一的 child 权限视图状态。详情打开时从 `listSubagentPermissions` 读取当前 pending 请求；父 Session 的 `subagent.permission.*` 事件和 child Session 的 `permission.*` 事件都通过同一组增删函数更新该状态，避免只依赖某一条事件流或一次请求的竞态结果。

详情抽屉统一渲染三种决策按钮：允许一次、始终允许、拒绝。提交由父组件的 `replySubagentPermission` 负责，沿用已有 busy 锁和成功后清理语义；失败不清理请求，并在抽屉附近保留错误提示和再次操作能力。

## Data flow

1. `toggleSubagentLive` 设置当前 child，并触发 child 权限查询、child 历史加载和 child 事件订阅。
2. 查询结果只有在 Session 生命周期和权限版本仍匹配时写入状态，避免旧响应覆盖实时事件。
3. `subagent.permission.requested` 或 child `permission.requested` 调用 `rememberSubagentPermission`；对应 resolved 事件调用 `clearSubagentPermission`。
4. 用户点击决策后进入 busy 状态，调用现有 adapter 方法；仅在 Promise 成功后清除请求并更新活动文案。

## UI contract

- 抽屉中每个 pending 请求显示 `action · resource`，长值单行省略并通过 `title` 保留完整值。
- 三个按钮使用现有 ChatSurface 按钮样式和中文/英文/日文 i18n 文案。
- 请求提交时按钮禁用；失败时按钮恢复，错误以 `role="alert"` 可感知地呈现。
- 抽屉不增加输入框、不新增全局授权，不改变主 Session 的权限交互。

## Testing

- 通过源级契约测试确认抽屉包含三种决策、错误区域和状态同步调用。
- 通过现有 ChatSurface smoke 测试验证真实 adapter 请求路径和成功/失败交互。
- 运行 `bun test` 与 `bun typecheck`（`packages/nexum-chat-surface`），再运行仓库级 `bun run check`。
