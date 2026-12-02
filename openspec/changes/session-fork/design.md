# Design

## Context

当前 Session 元数据由 `NexumSessionService` 和 `SessionStore` 管理，canonical 消息由独立的 `MessageStore` 管理；事件、执行声明和交互请求也分别拥有自己的存储端口。Session 创建会生成新的 UUID、校验工作目录并设置默认时间/状态。详见 `proposal.md` 和对应 delta specs。

## Goals / Non-Goals

**Goals:**

- 在实验性 Server 路由中编排一次可观察的 Session Fork。
- 复用现有 Session 创建与消息复制端口，使 File、Memory、SQLite 持久化实现共享同一行为。
- 对多步写入提供补偿清理，避免消息复制失败时留下孤立 Session。
- 保持 Client 返回 envelope 和现有 Session 方法风格一致。

**Non-Goals:**

- 不把 fork 变成跨进程事务或分布式锁。
- 不引入新的持久化格式、数据库表或事件类型。
- 不复制事件、执行、交互、权限策略、Memory、MCP 或 Session Tool binding。

## Decisions

### 在 Server 层编排，而不是扩展 SessionService

Server handler 同时持有 `NexumSessionService` 和 `MessageStore`，因此由 handler 先读取源 Session/历史，再调用现有 `sessionService.create`，最后写入新历史。这样避免让 SessionService 直接持有消息端口，也不会改变其他创建调用方的依赖配置。

备选方案是给 `NexumSessionService` 增加 `fork` 方法并把 MessageStore 注入 Core；该方案会扩大领域服务边界，并要求所有 Runtime 组合更新依赖，当前需求不需要这种耦合。

### 使用实验性子资源路由

接口使用 `POST /api/experimental/nexum/session/{sessionID}/fork`。源 Session ID 在 path 中，名称等新资源元数据在 JSON body 中，符合现有实验性 Session API 和 REST 约定。Client 方法返回 `NexumSession`，调用方从 `data.id` 获取新 ID。

备选方案是扩展 `POST /session` 增加 `sourceSessionID`；这会把普通创建与复制创建混在同一输入契约中，且不清晰表达源资源关系。

### 先创建元数据，再复制历史，并在失败时补偿

Session ID 由现有 `sessionService.create` 生成，随后用该 ID 保存源历史的独立副本。若历史保存失败，handler 删除新历史并删除新 Session；原始异常映射为 `NEXUM_SESSION_FORK_FAILED`，清理异常不暴露给调用方。该补偿边界适用于现有 File/Memory/SQLite Store；SQLite 当前没有跨 Store 的 fork 事务，因此不宣称原子跨存储提交。

### 源运行状态按已持久化历史快照复制

Fork 不要求源 Session 空闲。消息 Store 的 `load` 返回当前已持久化历史，源运行继续由原 SessionExecution 管理；新 Session 始终以 `idle` 创建且使用全新事件序列。这样 Fork 不会干扰源运行，也不会把 active execution claim 误绑定到新 ID。

## Risks / Trade-offs

- [跨 Store 部分失败] Session 创建成功而历史保存失败时可能短暂产生孤立记录 → handler 执行消息和 Session 补偿删除，并用测试验证清理。
- [源运行并发写入] Fork 读取时源 Session 可能正在追加历史 → 只复制 MessageStore 返回的已持久化快照，不承诺包含读取之后的消息；新 Session 后续可独立追加。
- [重复请求产生多个 Session] Fork 不使用幂等键，每次成功请求都生成新 ID → 文档明确该语义，调用方按需保存返回 ID；未来若需要重试复用再单独设计幂等契约。
- [历史复制成本] 大历史会增加请求耗时和内存占用 → 沿用当前 MessageStore 的整段 `load/save` 端口，当前 POC 保持同步请求语义；大规模异步复制不在本次范围。

## Migration Plan

无需数据库迁移或数据回填。部署新 Server/Client 后，旧客户端继续使用现有 Session API；新客户端可调用实验性 Fork 路由。回滚时移除新 Client 调用和路由代码即可，已创建的 Fork Session 仍是普通 Session，可由现有删除接口清理。

