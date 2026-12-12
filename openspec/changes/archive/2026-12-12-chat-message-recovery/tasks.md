# Tasks

## 1. 恢复时保留已提交用户消息

- [x] 1.1 在 `packages/nexum-chat-surface/test/event-recovery.test.ts` 增加恢复快照缺少当前 user Prompt 时仍保留且不重复的 RED 测试；实现 ChatSurface 恢复 reconciliation，验证 `cd packages/nexum-chat-surface && bun test test/event-recovery.test.ts test/chat-projection.test.ts`、包级 `bun typecheck` 和根目录 `bun run check` 通过。

### Task boundary and dispatch plan

- 模块代理：ChatSurface recovery
- 责任：为恢复快照保留已渲染 user Prompt，补充最小回归测试并完成包级与仓库级验证。
- 允许文件：`packages/nexum-chat-surface/src/chat-surface.tsx`、`packages/nexum-chat-surface/test/event-recovery.test.ts`，以及本 change 的 OpenSpec/设计文件。
- 越界工作：Protocol、Server、Client 公开契约、依赖、无关 UI 和其他包的行为改造。
- 依赖：现有 `ChatItem` 投影、`mergeHistoryItems`、`rebuildChatSnapshot` 和事件恢复状态机。
- 验证：先运行 `cd packages/nexum-chat-surface && bun test test/event-recovery.test.ts` 确认 RED，再运行两个定向测试、`bun typecheck` 和根目录 `bun run check`。
- 交付证据：失败测试原因、通过测试输出、最终 diff、OpenSpec strict validation 和审计记录。

## Workflow follow-up

- 完成实现后执行 OpenSpec strict validation、计划一致性审计、`code-review-spec`、前端交互规范审查和 per-task audit。
- 任务审计通过后标记 1.1 完成，创建带 OpenSpec footer 的原子提交，合并回 `develop` 并验证 ancestry。
- 全部任务完成后执行最终审计并归档 `chat-message-recovery`。
