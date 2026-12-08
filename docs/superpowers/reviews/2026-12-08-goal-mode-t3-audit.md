# 目标模式自动放行 T3 审计

日期：2026-12-08

任务：T3 ChatSurface 控件、测试与 README

## 范围

- `ChatProtocolAdapter` 增加 Session 目标模式切换能力，并由默认 Adapter 调用稳定接口。
- ChatSurface 输入栏底部按 A 方案渲染目标模式复选框。
- 复选框从 Session state 回显，切换时有忙碌态，失败会回滚并展示本地化错误。
- 中英日文案、响应式样式、根 README 和 ChatSurface README 更新。

## 交互审计

- 复选框使用原生 `input[type=checkbox]` 和关联 `label`，有 `aria-label`、禁用态和 hover/active 视觉反馈。
- 目标模式状态属于当前 Session；切换时使用当前生命周期校验，Session 切换不会把旧请求结果写回新 Session。
- Adapter 不提供 `setGoalMode` 时不渲染控件，保持自定义只读宿主兼容。
- 后端失败不会留下错误的乐观状态；错误文案随 UI locale 变化。
- 样式没有使用不兼容发布目标的 `:has()`，窄容器继续依赖既有 flex-wrap 布局。

## 验证证据

- `packages/nexum-surface-adapter`: `bun test`：12 pass；`bun typecheck`：通过。
- `packages/nexum-chat-surface`: `bun test`：91 pass；`bun typecheck`：通过。
- 全仓：`bun run typecheck`：15/15 包通过。
- `git diff --check`：通过。
- README 已同步更新：根 `README.md`、`README.zh-CN.md` 和 `packages/nexum-chat-surface/README.md`。

## 审计结论

未发现阻塞发布的交互、可访问性、兼容性或失败恢复问题。T3 可以交接给 T4。
