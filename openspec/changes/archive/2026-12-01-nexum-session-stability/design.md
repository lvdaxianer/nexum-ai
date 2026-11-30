# Design

## Context

当前 runtime 在创建时闭包捕获 coding loop，Server 的 SSE stream 在 iterator 异常时静默结束，Client 只建立一次 fetch 连接；Core 已有 run timeout 和事件游标基础，但 timeout、cancel、transport failure 仍混用普通失败语义。Application 的 Session Tool Runtime 将 global definitions 与 Session Tool 合并，并用共享状态保存 global tool 名称，不能表达单次 workflow 的显式白名单。

实现必须保持现有 Session、消息历史、权限和 Tool Provider 抽象，不修改 weave-agent、DIX HTTP body 契约或 CQ-01～CQ-10 规则。Protocol 字段和事件采用向后兼容的增量方式，旧事件在迁移期间继续可读。

## Goals / Non-Goals

**Goals:**

- 为一次 run 建立可取消、可超时、可分类的终态。
- 让 runtime 的 prompt、cancel 和 coding loop 共享当前 loop 引用。
- 让 SSE 断线恢复具有有限预算、退避、游标和去重语义。
- 让显式 workflow catalog 按 Session/run 隔离，并在执行层执行白名单。
- 传播四类关联字段，输出安全摘要和稳定 failure fingerprint。
- 用测试证明正常、超时、取消、重连、隔离和关联字段行为。

**Non-Goals:**

- 不修改 weave-agent 或为调用方添加兼容性补丁。
- 不修改 DIX HTTP body 契约、DIX 后端行为或质量门禁规则。
- 不引入持久化的完整请求体、脚本正文、模型凭据或工具执行函数。
- 不把本地 Session execution 改造成跨进程 exactly-once 集群调度。

## Decisions

### 1. 使用统一 ExecutionContext，并在 HTTP 边界生成 requestId

在 Protocol/Core 共享可选的 `requestId`、`traceId`、`sessionId`、`workflowId` 上下文。Server 校验并透传合法的 `x-request-id`/`x-trace-id`，缺失时生成；workflowId 由调用方按 opaque metadata 提供。Core 在生成事件时复制上下文，旧的直接构造事件仍允许缺省字段以保持内部测试和旧 Provider 兼容。

选择增量可选字段而不是将所有旧事件构造器立即改成必填，是为了避免破坏现有 Adapter 和事件回放；新生成的 Session/run/tool 事件始终填充字段。

### 2. 用稳定 facade 解决 loop 替换，而不是让调用方重新绑定闭包

Runtime 内部保存当前 loop 引用，`codingLoop` 暴露 getter/setter 或等价的受控替换入口，`prompt`、`cancel` 和 getter 都读取同一引用。Application 在包装 MCP ready loop 或注入 workflow loop 时通过该入口更新引用。

选择单一可变引用而不是分别重建三个闭包，是为了避免 prompt/cancel/codingLoop 之间出现版本分裂；不要求调用方直接修改三个函数。

### 3. Core 保留内部错误类型，Server/Client 负责公共错误码映射

Core 扩展 run failure 分类并在终态事件中保留 timeout/cancelled/disconnected/transport 事实；Server 将其映射到 `NEXUM_RUN_TIMEOUT`、`NEXUM_RUN_CANCELLED`、`NEXUM_SESSION_DISCONNECTED` 和 `NEXUM_TRANSPORT_ERROR`。原始异常只进入安全日志边界，不进入 HTTP message 或事件正文。

选择分层映射而不是让 Core 依赖 HTTP 错误码，保持 Schema/Core/Protocol/Server 的依赖方向，并允许非 HTTP Runtime 使用同一终态语义。

### 4. SSE 使用 Last-Event-ID/sequence 恢复，客户端负责有限重连

Server 继续使用 EventHub 的稳定 sequence 和 `Last-Event-ID`，并补充 heartbeat 与结构化 transport frame。Client 保存最后消费的 event ID/sequence，连接异常时按指数退避重连，次数和总时间均受上限约束；达到上限后抛出 transport error。事件消费以 event ID/sequence 去重，工具调用只由 Core 产生一次，SSE 重连不会再次执行工具。

选择客户端重连、服务端回放的组合，而不是服务端无限保持连接，是因为 HTTP 连接断裂后服务端无法保证客户端仍在接收，且无限等待会掩盖真实故障。

### 5. 显式 catalog 使用 per-run snapshot 和执行白名单

在 run input 中加入显式 catalog 元数据。默认模式沿用现有 global + Session Tool 合并；explicit/DIX-only 模式只使用声明的 definitions。Application 保存按 Session/run 的 snapshot 和 allowed names，`resolveCatalog` 与 `execute` 都校验 snapshot，拒绝不在白名单的名称。catalog resolved 事件只包含版本、Tool ID、workflowId 和 traceId。

选择 snapshot 而不是在每次 execute 时重新读取全局目录，是为了保证一次 run 的模型看到的目录与实际执行授权一致，也避免共享 `globalNames` 在并发 Session 间串扰。

### 6. failure fingerprint 只使用稳定安全输入

fingerprint 输入只包括规范化的 failureCode、terminalState、operation、catalog/tool 标识等有限安全字段，不包含 requestId、traceId、Session ID、时间、原始 prompt 或脚本正文。使用稳定排序和 SHA-256 输出固定长度摘要，并在日志/终态中复用。

选择稳定摘要而不是异常 message hash，是为了避免上游动态文本、时间戳和敏感请求内容导致同一失败不断生成新指纹。

### 7. 兼容事件保留，canonical 生命周期新增

新增 `session.started`、`run.started`、`tool.started`、`tool.completed`、`run.completed`、`run.failed`、`run.cancelled`、`run.timeout` 和统一的 `session.completed` canonical 事件；现有 `session.failed`、`session.cancelled`、`tool.request`、`tool.result`、`run.settled` 继续输出为兼容事件，并固定在对应生命周期位置。客户端同时支持新旧事件类型。

选择 additive 迁移而不是删除旧事件，是为了让现有页面和历史回放继续工作；新测试以 canonical 顺序和兼容事件的稳定位置分别断言。

## Risks / Trade-offs

- [新增事件导致事件数量增加] → 事件摘要统计使用 eventCount，客户端按 event ID 去重；保留事件序列上限和现有 EventHub 生命周期。
- [旧消费者不认识新终态] → 保留 `run.settled` 与旧 `session.*` 兼容事件，公共 API 新字段均可选。
- [重连期间事件历史被截断] → 达到重连预算立即返回 `NEXUM_TRANSPORT_ERROR`，并保留 lastEventId 供调用方诊断，不无限等待。
- [显式 catalog 绕过执行授权] → catalog snapshot 同时用于模型 definitions 和 execute 白名单；未声明名称在执行层再次拒绝。
- [错误摘要泄露输入] → failure fingerprint 和日志字段采用 allowlist，禁止完整 body、凭据和脚本正文；新增日志测试检查敏感字段不出现。
- [超时取消清理竞态] → active run 使用一次性终态锁和 AbortSignal；终态事件只发布一次，重复 cancel 读取已结算状态。

## Migration Plan

1. 先发布兼容的 Protocol/Core/Application 类型和事件字段，再启用 Server/Client 的新分类和重连逻辑。
2. 旧调用方不提供 workflowId 或 catalog 时继续使用默认 Tool 合并逻辑；显式 catalog 只对提供该字段的 workflow 生效。
3. 监控 timeout、cancel、transport 错误码和 reconnectCount；发现异常时可通过配置降低重连预算或关闭新客户端重连路径。
4. 回滚代码时，旧客户端仍可读取兼容 `session.*`/`run.settled` 事件；新增事件不会改变已有消息历史格式。

