# Design

## Context

当前 Server 在 Prompt 边界只把 `X-Request-ID` 和 `traceId` 传入 Coding Loop，没有持久化请求身份；Core 的活动运行和 Permission/Question 等待者仍主要位于进程内存。Session 持久化了消息、执行声明和事件，但没有模型配置快照，Event Hub 只保留有限历史且不能告诉客户端 cursor 是否已经过期。

本设计覆盖 Protocol、Server、Core、Application 和 Persistence 的公共契约，保持 Chat Runtime 与 Craft 业务绑定解耦。Proposal 中的 Motivation 和规格 delta 定义了外部目标。

## Goals / Non-Goals

**Goals:**

- 让 Prompt、Continue、Fork 在请求重试和 Runtime 重启下不会重复产生核心副作用。
- 让 Session 的模型选择、Permission/Question 状态和执行恢复具有持久化且可观察的边界。
- 让 SSE 客户端能够识别重复、断线和历史 cursor 过期，并安全重建状态。
- 让 SQLite、File、Memory 和 PostgreSQL 通过同一组领域 Port 实现一致的行为；数据库适配器负责自己的原子性。
- 为 stable API 提供完整的错误码、HTTP 状态和恢复动作契约。

**Non-Goals:**

- 不实现 Nexum Craft 的 project/workspace/round binding、Bridge、用户租户权限或业务归档。
- 不把持久化 execution claim 变成跨进程锁、fencing 或 exactly-once 保证。
- 不在本 change 内重写模型 Provider 协议；只固定 Runtime 对模型选择的快照语义。

## Decisions

### 1. 使用持久化 Idempotency Port，而不是只依赖 requestId

新增领域 Port 保存 operation、scope、idempotency key、请求 fingerprint、执行身份、状态和安全响应快照。Prompt、Continue 和 Fork 进入 Server 后先完成输入校验，再通过该 Port 做 claim；相同 key 与相同 fingerprint 返回已有记录，不同 fingerprint 返回 `NEXUM_IDEMPOTENCY_CONFLICT`。

幂等记录采用 `pending/accepted/completed/failed` 等可查询状态，并保存预先生成的 execution ID 或 target Session ID。这样即使进程在副作用完成后、写响应前退出，重试也能通过 durable identity 找到原结果。

选择 Port 而不是在 HTTP handler 中维护 Map，是因为跨重启和 PostgreSQL 多进程场景必须共享记录。Memory/File 适配器只承诺单进程或单实例语义；SQLite/PostgreSQL 使用原子 claim，避免 read-then-write 竞争。

### 2. Prompt 的 claim 与执行身份先于 Coding Loop

Server 为每个新 Prompt 生成 execution ID 和请求 fingerprint，先 claim 幂等记录，再把 execution ID 传给 Coding Loop。首次请求继续现有 admission 流程；重复请求只读取幂等记录和 execution 状态，不再次追加 canonical user message。

Prompt 的最终响应保存为 caller-safe 快照。失败也要记录稳定错误和 trace 关联，避免客户端因超时而无法区分“未执行”和“已失败”。Continue 复用同一机制，但不得追加用户消息。

### 3. Fork 通过预分配目标 ID 和可恢复 reservation 保证重试

Fork 在 claim 阶段预分配目标 Session ID，并把 source Session、请求 fingerprint 和 target ID 写入幂等记录。创建目标 Session 时使用该 ID；重试先检查 reservation 和目标 Session：目标已存在则返回它，reservation 未完成则继续完成创建，fingerprint 不一致则冲突。

这比简单在 Fork 完成后再写幂等记录更安全，因为后者在“Session 已创建但幂等记录未写入”的崩溃窗口会产生重复目标。源历史复制失败仍执行现有清理，并将 reservation 标记为 failed。

### 4. Session 保存模型快照，模型端口按快照解析

Session 增加可公开但不含凭据的 model snapshot，包括稳定 model ID、kind/capabilities 和配置摘要。首次 Prompt 在 admission 阶段绑定快照；后续 Prompt、Continue、Recovery 从 Session 读取同一快照，不再直接读取当前默认模型。

模型配置更新仍可作用于未绑定的新 Session。Session 级模型切换只允许在 idle 或终态进行，并以事件记录旧值、新值和安全 digest。模型配置不可用时保留 Session 快照和历史，不静默 fallback 到其他模型。

### 5. 交互记录与等待者分离

Permission/Question 的 durable record 只保存安全请求摘要和生命周期，不保存 Promise、resolve 函数或进程对象。Runtime 启动时扫描 pending record：能够根据 execution/history 重建等待者时重新注册；不能安全重建时转换为 `recovery_required`，由显式恢复操作重新建立交互，而不是继续使用失效的旧 Promise。

回复操作按 Session ID、request ID 和交互状态校验，并对重复 reply 返回同一最终结果。跨 Session reply 保持稳定拒绝。

### 6. Event Hub 提供 retention 边界，Client 负责 gap 重建

Event Hub 保留每个 Session 的 oldestSequence/latestSequence 元数据。订阅时若 `afterSequence` 或 `Last-Event-ID` 早于 oldestSequence，Server 返回 `NEXUM_EVENT_CURSOR_EXPIRED`，并附安全的恢复边界。Client 收到事件后检查 sequence 连续性，发现 gap 时暂停增量更新，调用 state 与 stable history 重建，再继续订阅。

PostgreSQL 的 sequence 分配继续使用事务行；多进程 live fan-out 通过明确的事件通知适配器抽象，未配置时 capabilities/readiness 暴露仅支持持久化 replay 的限制。

### 7. 版本化稳定 API 通过兼容别名演进

messages、continue、fork 和新增的幂等字段先进入 `nexum.runtime.v1` 的 stable contract；现有 experimental 路径在兼容窗口内保留并转发到同一实现。Protocol 集中声明错误码、输入字段和响应 envelope，避免 Server 直接产生未被 TypeScript union 覆盖的字符串。

### 8. 以 TDD 验证真实失败模式

每个任务先在对应 package 写失败测试，覆盖重复请求、响应丢失、进程重启、并发 claim、模型变化、交互恢复、cursor 过期和多进程事件。Memory/File/SQLite 使用单元和集成测试；PostgreSQL 测试在 `NEXUM_TEST_POSTGRES_URL` 存在时运行真实数据库场景。

## Risks / Trade-offs

- [Risk] 幂等记录和业务副作用跨多个 Store 可能出现半完成状态 → 使用预分配身份、原子 claim、可重入 reconcile 和持久化失败状态，不宣称 exactly-once。
- [Risk] 老客户端只发送 requestId 或不发送幂等键 → 保留现有行为作为兼容模式，但稳定 v1 客户端必须发送幂等键，并在 capabilities 标识是否强制。
- [Risk] 交互等待者无法安全从任意调用栈恢复 → 暴露 `recovery_required`，要求显式重新发起，而不是伪造旧 Promise 已恢复。
- [Risk] 事件 retention 仍可能导致客户端拿不到完整历史 → cursor 过期必须可观察，并要求 state/history 重建；历史 API 在稳定化前不承诺完整自动恢复。
- [Risk] PostgreSQL 多实例没有跨进程 live fan-out 会造成实时延迟 → 在 capabilities 中声明限制，并提供通知适配器或要求部署层使用同一事件节点。
- [Risk] 新字段和 stable 路径改变生成 Client → 先更新 Protocol，再从 `packages/client` 重新生成，禁止手工改生成文件。

## Migration Plan

1. 先部署兼容的数据结构和可选 Store；旧记录按缺省值读取，不改变已有 Session 历史。
2. 发布 Protocol v1 新字段和错误码，Server 同时保留 experimental 路径别名。
3. 开启 Prompt/Fork 幂等写入和模型快照；旧客户端缺少 key 时返回 capabilities 指示的兼容结果。
4. 部署交互恢复和事件 cursor 过期逻辑，先观察 recovery_required、cursor expired 和重复请求指标。
5. PostgreSQL 完成真实迁移、恢复和多实例事件验收后，再将 stable 能力标记为 production-ready。
6. 回滚时保留新增数据表/字段，关闭新行为开关并继续读取旧 Session；不得删除幂等记录、模型快照或事件历史。

## Open Questions

无。模型快照绑定时机、交互不可恢复语义、cursor 过期错误和 Craft Bridge 的边界已在本设计中固定。
