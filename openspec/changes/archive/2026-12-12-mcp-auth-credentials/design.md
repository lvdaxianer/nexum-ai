# Design

## Context

当前 MCP Registry 已经拥有 Global/Session Scope、连接快照、有限重试、OAuth Credential Store 和 Runtime 控制 API。问题集中在两个边界：`disabled` 还没有被明确建模为禁止任何自动连接的管理状态；凭证模型主要围绕 OAuth，无法让 API Key 等认证方式通过统一抽象接入。控制面在 Runtime 请求失败时还会保留旧列表，导致旧的 `connected` 状态被误认为当前事实。

## Goals / Non-Goals

**Goals:**

- 在 Core 中建立不可绕过的禁用优先级和连接失败分类。
- 将 OAuth、API Key、Bearer Token 和后续认证方式接入同一 Credential Store / Auth Adapter 边界。
- 让 Application、Server、Client、Agent Tool 和 Workbench 使用 Runtime 的同一安全状态。
- 保证凭证只在连接建立的短生命周期内被读取和注入，公开状态只返回安全摘要。
- 保留现有 Context7 无凭证注册行为，不为 Context7 写专用凭证分支。

**Non-Goals:**

- 本次不实现云端 Secret Manager、多租户密钥托管或硬件密钥系统。
- 本次不允许通过 Agent 对话直接传递原始 API Key。
- 本次不改变 MCP 的 Global/Session 语义和工具命名空间。
- 本次不把任意用户传入的敏感 HTTP Header 重新开放为持久化配置。

## Decisions

### 1. `disabled` 作为连接状态机的最高优先级

Core Registry 的每个 Entry 保留配置中的 `disabled` 管理意图。`register`、`connect`、retry timer、连接完成回调和工具调用恢复路径都必须在建立连接前检查该意图。`stopEntry` 负责递增 generation、取消 timer、终止 operation、清理连接并发布 `disabled`，从而使晚到的连接结果不能复活 Entry。

选择在 Core 统一处理，而不是在 UI 或 Server 层拦截，是因为 Agent Tool、HTTP API、启动恢复和连接事件都必须共享同一不变量。

### 2. 只对可恢复连接错误进行有限重试

Connector 返回的错误由 Core 分类为 transient connection、authentication/credential 或 invalid configuration。只有 transient connection 进入现有退避预算；授权、凭证和配置错误直接进入安全状态。手动 `connect`/`retry` 仍然经过 `disabled` 检查。

这样可以避免 OAuth 未授权、错误 API Key 或非法 URL 被无限重试，同时保留网络抖动时的自动恢复。

### 3. 凭证引用与凭证内容分离

MCP Server 配置只保存非敏感 endpoint、transport、scope 和 `credentialRef` 等元数据。Credential Store 使用 Server identity + Scope 作为隔离键，OAuth 现有字段继续兼容；API Key 等新增凭证类型只通过内部受控接口读取。

公开 API 和 Agent Tool 只返回 `credentialConfigured`、`kind`、`expiresAt`、`needsAuthorization` 等摘要。任何携带 Authorization、Cookie、Token、Secret、Password 或 API Key 的公开配置继续拒绝。

### 4. Auth Adapter 负责临时注入，Connector 负责传输

Auth Adapter 根据 credential kind/provider metadata 将凭证转换为 OAuth provider 或连接请求所需的临时认证材料；MCP SDK Connector 只消费适配结果并建立连接，不持有业务层的凭证决策。Context7 通过普通无凭证 Provider 配置接入，不增加特例。

### 5. 控制面将 Runtime 可用性与 Server 状态分开

Workbench 保存成功响应得到的 Server 行，但一旦列表或控制请求失败，必须进入 Runtime unavailable 视图，不能继续把旧的 `connected` 行当成当前事实。成功刷新仍使用稳定 ID 增量合并，以保持抽屉行和刷新状态稳定。

## Risks / Trade-offs

- [Risk] 现有 File/SQLite/PostgreSQL 凭证存储的保护强度不同 → 统一禁止公开读取和日志输出，File 保持 `0600`，并在后续 Secret Manager 计划中补充系统密钥环或加密存储。
- [Risk] Connector 错误分类不完整会导致连接失败不重试或错误重试 → 先以稳定的 Core 错误码覆盖网络、授权、凭证和配置四类，并为每类添加行为测试。
- [Risk] Runtime 请求短暂失败时清理列表会降低连续性 → 抽屉保留结构但标记 unavailable，禁止显示“当前已连接”；Runtime 恢复后通过显式刷新重新建立事实快照。
- [Risk] API Key 注入位置因服务而异 → 首期只支持 Provider Adapter 声明的固定注入策略，不开放任意 header/query 配置。

## Migration Plan

1. 先在 Core 增加禁用优先级和错误分类测试，再实现最小状态机改动。
2. 在 Persistence/Application 增加凭证引用与状态摘要，兼容现有 OAuth Credential Store 数据。
3. 在 Integrations 接入 Auth Adapter，先保持 Context7 和 OAuth 行为不变，再增加一个不含真实密钥的 API Key Connector 测试。
4. 更新 Protocol/Client/API 与 Workbench 抽屉，确保旧客户端仍能读取已有 MCP 状态。
5. 完成全量检查后在本地 Runtime 做禁用、失败重试、凭证缺失和恢复验证。

## Open Questions

- API Key 的本地安全录入优先采用系统 Keychain 还是先采用受限 File Store；本次接口先保留 Credential Store 抽象，不阻塞 Runtime 行为实现。
