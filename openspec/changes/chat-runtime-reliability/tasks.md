# Tasks

## 1. Protocol and persistence contracts

- [x] 1.1 在 `packages/nexum-protocol/src/index.ts` 定义幂等请求字段、模型快照、交互恢复状态、cursor 过期信息和完整错误码，并为每个新类型添加协议测试；验证 `bun test`（`packages/nexum-protocol`）通过。
- [x] 1.2 在 `packages/nexum-core` 增加 Idempotency、Model Snapshot 和 Interaction Recovery 的领域 Port，明确 fingerprint、scope、状态迁移和 caller-safe 响应；验证 `bun typecheck`（`packages/nexum-core`）通过。
- [x] 1.3 在 `packages/nexum-persistence` 增加通用持久化组合接口，并在 File、SQLite、PostgreSQL、Memory 适配器中实现 claim/get/settle 语义；验证各适配器的重复 claim、重启读取和 Session 隔离测试通过。

## 2. Prompt idempotency

- [ ] 2.1 在 `packages/nexum-server/test/server.test.ts` 和 `packages/nexum-core/test` 先添加 Prompt 响应丢失重试、相同 key 并发、相同 key 不同 payload、Runtime 重启后的失败测试；验证新测试在实现前按预期失败。
- [ ] 2.2 修改 `packages/nexum-server/src/index.ts` 和 `packages/nexum-core/src/index.ts`，让 Prompt 在 admission 前 claim 幂等记录、预分配 execution ID，并在重复请求时返回原受理/终态结果；验证上述 Prompt 测试通过且不会追加重复 canonical user message。
- [ ] 2.3 在 `packages/nexum-client/src/index.ts` 暴露 stable Prompt 幂等字段和执行身份，并更新客户端测试；验证 `packages/nexum-client` 的 SSE/Prompt/错误测试通过。

## 3. Fork and Continue idempotency

- [ ] 3.1 为 Fork 和 Continue 添加重复请求、并发请求、重启后重试和 fingerprint 冲突测试；验证测试覆盖“只创建一个 Fork Session”和“不追加重复 Prompt”。
- [ ] 3.2 修改 Fork reservation 和 Continue admission，使其使用持久化幂等身份、预分配目标/执行 ID，并返回稳定冲突错误；验证 `packages/nexum-server/test/server.test.ts`、`packages/nexum-core/test/run-lifecycle.test.ts` 通过。
- [ ] 3.3 将 messages/continue/fork 接入版本化 stable Client API，同时保留 experimental 兼容别名；运行 `bun run generate`（`packages/client`，如公共 Protocol/Server HttpApi 发生变化）并验证生成 Client 测试通过。

## 4. Session model snapshot

- [ ] 4.1 为模型快照添加模型配置变化、默认模型变化和 Session 重启恢复的失败测试；验证模型变化前后测试能区分当前默认配置与 Session 固定快照。
- [ ] 4.2 在 `packages/nexum-core`、`packages/nexum-application` 和 persistence adapters 中持久化并解析 Session model snapshot；验证 Prompt、Continue、Recovery 使用相同模型且不可用时不 fallback。
- [ ] 4.3 添加 stable Session model change API 和安全审计事件，限制 running Session 修改模型；验证状态冲突、审计事件、敏感凭据脱敏测试通过。

## 5. Permission and Question recovery

- [ ] 5.1 为 Permission/Question 增加重启期间 pending、可恢复、不可恢复、重复 reply 和跨 Session reply 的失败测试；验证旧的 orphaned 行为被稳定状态替代。
- [ ] 5.2 修改 `packages/nexum-core/src/permission.ts`、`packages/nexum-application/src/context.ts` 和 interaction stores，使 durable record 与进程内 waiter 分离，并在启动时恢复或标记 `recovery_required/expired`；验证重启后 Session state 和 reply API 行为一致。
- [ ] 5.3 更新 Server/Client 的 Permission/Question stable contract 和 caller-safe 错误映射；验证 `packages/nexum-server` 全部交互测试及跨 Session 隔离测试通过。

## 6. Event cursor and gap recovery

- [ ] 6.1 为 File/SQLite/PostgreSQL Event Hub 添加 oldest/latest sequence、cursor expired 和 gap 的失败测试；验证历史窗口外的 cursor 不会静默返回不完整事件。
- [ ] 6.2 修改 `packages/nexum-persistence*/src/events.ts` 和 `packages/nexum-server/src/index.ts`，提供稳定 cursor 过期错误、恢复边界和 retention 元数据；验证 SSE heartbeat、Last-Event-ID、afterSequence 和过期 cursor 测试通过。
- [ ] 6.3 修改 `packages/nexum-client/src/index.ts`，检测 sequence gap 后暂停增量消费并通过 state/history 重建；验证重连不重复工具调用且 gap 可恢复。

## 7. PostgreSQL and runtime boundary hardening

- [ ] 7.1 为 PostgreSQL 增加真实环境下的 migration、重启、并发 claim、事件 replay 和 50-session load 验收；验证设置 `NEXUM_TEST_POSTGRES_URL` 后相关测试全部运行而不是 guard pass。
- [ ] 7.2 为 Event Hub 增加跨进程实时通知 Port，或在 capabilities/readiness 中明确 live fan-out 限制；验证两个 Runtime 进程间不会静默丢失事件。
- [ ] 7.3 为 Session directory 增加可配置 root allowlist 和符号链接边界测试；验证任意绝对路径、目录穿越和外部 symlink 均被稳定拒绝。

## 8. Integration verification and release contract

- [ ] 8.1 更新 Runtime API 文档，列出 stable/experimental、幂等字段、错误码、cursor retention、模型快照和交互恢复语义；验证文档示例与实际 HTTP 测试一致。
- [ ] 8.2 运行各 package focused tests、PostgreSQL integration tests（若环境可用）和根目录 `bun run check`；记录 pass/fail 及未覆盖的外部环境依赖。
- [ ] 8.3 执行 OpenSpec change 验证、计划一致性审计、backend reliability/code review gates，并确认没有实现 Craft Bridge 或业务归档职责。

## Workflow follow-up

- 所有任务完成并通过审计后，将每个任务分支按 `SOURCE_BRANCH=dev-v0.0.1` 合并回 `dev-v0.0.1`。
- 全部实现和验证完成后归档 `chat-runtime-reliability` change，并验证归档规格与实现一致。
