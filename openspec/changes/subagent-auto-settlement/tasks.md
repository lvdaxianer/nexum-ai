# Tasks

## 1. 统一 Session 事件追加与 sequence

- [x] 1.1 在 `packages/nexum-persistence/test/events.test.ts` 增加并发追加测试：两个异步发布者同时向同一 Session 写入事件，断言 sequence 唯一、连续，订阅顺序与 sequence 顺序一致；运行 `cd packages/nexum-persistence && bun test test/events.test.ts` 并确认新测试先失败。
- [x] 1.2 在 `packages/nexum-core/src/index.ts` 与 `packages/nexum-persistence/src/events.ts` 增加可选的内部 `append` 事件能力，令生产 Event Hub 在同一个串行边界内分配 sequence、持久化并通知订阅者；保留旧 `publish`/`nextSequence` 端口的兼容回退，并让第 1.1 项测试通过。
- [x] 1.3 在 `packages/nexum-core/src/index.ts` 和 `packages/nexum-core/src/subagent-coordinator.ts` 将 Coding Loop 与子代理生命周期事件改为优先使用统一 `append`，删除生产路径上的 coordinator 本地父 Session sequence 分配；运行 `cd packages/nexum-core && bun test test/run-lifecycle.test.ts test/subagent-coordinator.test.ts`。
- [x] 1.4 在 `packages/nexum-persistence/test/events.test.ts` 增加发布失败、重连回放和重复 eventID 测试，确认失败不会制造不可恢复的 sequence gap；运行 `cd packages/nexum-persistence && bun test test/events.test.ts`。

## 2. 实现 child settlement 的自动通知与幂等结果

- [x] 2.1 在 `packages/nexum-core/test/subagent-coordinator.test.ts` 增加 RED 测试：child 终态后父目录产生一次 result-ready 通知，重复 finalize 不产生第二条通知，`collect` 返回同一 resultID；运行 `cd packages/nexum-core && bun test test/subagent-coordinator.test.ts` 并确认新测试失败。
- [x] 2.2 在 `packages/nexum-core/src/subagent.ts` 为 child entry 增加 parent settlement delivery 状态和稳定 notification identity，扩展 `ModelMessage` 的 runtime 来源字段，并在对应 persistence/store 校验中保持旧记录兼容；运行 `cd packages/nexum-core && bun typecheck`。
- [x] 2.3 在 `packages/nexum-core/src/subagent-coordinator.ts` 实现父 settlement 消息构造、父级 admission 串行化和结果投递状态更新：已完成结果只追加一次，失败/取消/超时也生成安全摘要，通知失败保留 pending；让第 2.1 项 RED 测试转 GREEN。
- [x] 2.4 在 `packages/nexum-application/test/subagent-runtime.integration.test.ts` 增加自动通知、通知丢失后 collect 补读、重复 collect、取消等待不取消 child 的集成测试；运行 `cd packages/nexum-application && bun test test/subagent-runtime.integration.test.ts test/subagent-tools.test.ts`。

## 3. 让父 Agent 在安全边界自动继续

- [x] 3.1 在 `packages/nexum-core/test/subagent-coordinator.test.ts` 和 `packages/nexum-application/test/runtime.test.ts` 增加父 Session 正常完成后保留 active child、child 完成后只启动一次 continuation 的 RED 测试；同时增加父失败、取消、超时时 child 被取消且不继续父 Agent 的测试，并确认测试先失败。
- [x] 3.2 扩展 `NexumSubagentRunner` 和 Application runtime 适配，使 coordinator 能在父 Session 不再 running 时追加 settlement message 并调用带稳定 execution identity 的 `continue`；父 Session 正在运行时只保留 pending，父运行返回后再 flush。
- [x] 3.3 修改 `packages/nexum-application/src/index.ts` 的 `beforeTerminal` 与 `withSubagentDrain`：正常 completed 不关闭 active child，failed/cancelled/timeout 继续关闭 child；接入父 settlement flush，并运行第 3.1 项测试。
- [x] 3.4 为进程恢复增加测试：Runtime 重启后 pending settlement 能补投递，已 collected 的 child 不会再次自动 continuation；运行 `cd packages/nexum-core && bun test test/subagent-coordinator.test.ts test/execution-recovery.test.ts` 和 `cd packages/nexum-application && bun test test/subagent-runtime.integration.test.ts`。

## 4. 调整模型工具契约与结果展示

- [x] 4.1 在 `packages/nexum-application/test/subagent-tools.test.ts` 增加工具描述断言：`subagent`/`subagent_fork` 说明结果通常自动通知，`subagent_collect` 是通知缺失或完整结果查询时的兜底；确认当前描述测试先失败。
- [x] 4.2 修改 `packages/nexum-application/src/local-tools.ts` 的工具描述，移除“每个 child 必须 collect”的强制要求，明确自动通知、结果持久化和 collect 兜底边界；运行 `cd packages/nexum-application && bun test test/subagent-tools.test.ts`。
- [x] 4.3 修改 `packages/nexum-server/src/index.ts` 与 `packages/nexum-chat-surface/src/chat-surface.tsx`，识别 runtime settlement source 并以“子代理已完成/失败/取消”的通知样式展示，不把它渲染成普通用户消息；运行 `cd packages/nexum-chat-surface && bun test test/chat-projection.test.ts`。

## 5. 修复 gap 恢复和终态投影

- [x] 5.1 在 `packages/nexum-chat-surface/test/event-recovery.test.ts` 与 `packages/nexum-chat-surface/test/chat-projection.test.ts` 增加 RED 测试：gap 隐藏 child settlement 时恢复 state/messages 后显示终态；恢复无法确认时显示恢复中而非永久 running；重复 terminal 事件不重复插入；确认新测试先失败。
- [x] 5.2 修改 `packages/nexum-client/src/index.ts` 的 gap 恢复协议，校验恢复游标、重建消息和终态，并区分 `NEXUM_EVENT_GAP` 与普通 transport reconnect；让第 5.1 项客户端测试通过。
- [x] 5.3 修改 `packages/nexum-chat-surface/src/chat-surface.tsx` 的 gap 错误分支，使 busy、thinking、父运行、子代理目录和 historyError 一起根据权威恢复结果收敛；运行 `cd packages/nexum-chat-surface && bun test test/event-recovery.test.ts test/chat-projection.test.ts`。

## 6. 集成验证与交付审计

- [x] 6.1 运行 Core、Application、Persistence、Chat Surface 的 focused tests，确认事件序号、自动通知、collect 兜底、父终态策略和 gap 恢复全部通过。
- [x] 6.2 运行 `bun run check`，修复完整 lint/type-check 中暴露的跨包问题；仓库没有 `packages/client` 或 `bun run generate`，实际 `packages/nexum-client` 已完成 typecheck。
- [x] 6.3 使用隔离端口启动项目现有本地 UI 和真实 Runtime 完成组合烟测；child 自动通知、collect 兜底及 SSE gap 通过 Application/Client 自动化场景覆盖，避免接管用户正在运行的 4097 服务。
- [x] 6.4 完成 plan-implementation consistency audit、code-review-spec、backend-reliability-guidelines、frontend-interaction-guidelines 和 per-task audit，确认所有任务测试和文档已落地后提交独立 worktree。

## Workflow follow-up

- OpenSpec 任务全部完成后运行 `openspec validate subagent-auto-settlement --type change --strict --no-interactive`。
- 每个独立任务通过 RED/GREEN、相关领域审查和 per-task audit 后提交 conventional commit，并合并回 `develop`。
- 最终完成全量验证、变更归档和工作树清理。
