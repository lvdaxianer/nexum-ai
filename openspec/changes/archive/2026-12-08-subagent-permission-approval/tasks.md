# Tasks

## 1. 子代理权限审批闭环

- [x] 1.1 在 `packages/nexum-chat-surface/test/subagent-permission-drawer.test.ts` 增加 RED 契约，验证详情抽屉包含允许一次、始终允许、拒绝三个按钮、失败提示和权限事件同步；先运行包目录内的 focused test 并确认因当前实现缺少行为而失败。
- [x] 1.2 在 `packages/nexum-chat-surface/src/chat-surface.tsx` 和必要的 `styles.css` 中完成最小修复：统一初始查询与 parent/child 事件更新、保留失败请求、渲染三种决策并保护重复提交；重复运行 focused test 验证通过。
- [x] 1.3 运行包级测试、类型检查和仓库根目录 `bun run check`，完成实现与 OpenSpec 一致性、交互规范、代码审查和 per-task audit；确认权限请求成功/失败路径均有证据。

## Workflow follow-up

- 完成任务门禁后创建一个包含实现、测试和 OpenSpec 文件的原子提交，并合并回 `develop`。
- 通过最终审计后归档 `subagent-permission-approval` change，并验证集成分支包含全部修复。
