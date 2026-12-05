# Design

## Context

现有 `NexumPersistence` 组合已经把 Session、Message、Interaction、Execution、Event、配置、Memory、Skill 注册和 Session Tool binding 暴露为独立 Port；SQLite 适配器负责本地 schema、事务和重启恢复。本变更沿用这些边界，为单个 Server 进程内约 50 个并发 Session 提供 PostgreSQL 实现。

## Goals / Non-Goals

**Goals:**

- 提供可替换的 `@nexum/persistence-postgres` 完整持久化组合。
- 使用有界 PostgreSQL 连接池，避免每个 Session 创建连接。
- 让高频 Session 状态、消息、交互、执行记录和事件写入按 Session 分散。
- 保持现有 Port 的输入校验、错误、幂等、事件游标和 Session 删除语义。
- 支持自动迁移、未来版本拒绝、重启恢复、超时和优雅关闭。
- 用真实 PostgreSQL 集成测试和 50 Session 并发压测建立基线。

**Non-Goals:**

- 不实现多 Server 副本之间的事件广播。
- 不实现跨进程 Session 执行租约、抢占或分布式锁。
- 不修改 Core 的 `MessageStore` 快照接口为追加式接口。
- 不新增会话默认 Skill 或会话级 Skill 配置 API。
- 不修改 HTTP API、Protocol 或 Client 生成文件。

## Decisions

### 1. 使用独立 PostgreSQL Persistence 包

新增 `packages/nexum-persistence-postgres`，只依赖 `@nexum/core` 和 `@nexum/persistence`。Application 只接收 `NexumPersistence`，不导入驱动类型。公开入口提供 `createPostgresPersistence(options)`，并由 Application 的 Runtime 组合器显式选择该适配器。

驱动采用 Bun 兼容的 `postgres` 客户端；连接、查询、事务和关闭能力集中封装在包内，Store 不直接创建连接。

### 2. 热路径结构化表，冷数据 JSONB

高频数据使用独立表：

- `nexum_session`：Session 元数据和状态。
- `nexum_message_history`：每个 Session 一份带版本的 JSONB canonical history，保持当前 `MessageStore.save` 快照语义。
- `nexum_interaction`：按 request ID 保存权限/Question 交互。
- `nexum_execution`：按 execution ID 保存 claim、settle 和恢复状态。
- `nexum_event`：按 Session 和 sequence 保存事件历史。
- `nexum_event_sequence`：每个 Session 的序号分配行。
- `nexum_session_tool_binding`：Session Tool binding 安全元数据。

低频且结构变化较多的数据使用带 `(namespace, record_key)` 主键的 `nexum_record` JSONB 表：Model Config、Role Prompt、Permission Policy、Memory、Skill Registration、Locale 和 MCP 配置。读取和 list 都使用固定上限，禁止无界 materialize。

这样既不把所有状态压进一个全局 JSON 文档，也不要求第一版改变 Core 的消息历史契约。

### 3. 连接池和生命周期

每个 Runtime 创建一个连接池，默认最大连接数从 10 开始并允许配置；不按 Session 创建连接。连接获取、普通查询、事务和关闭都有独立的有界超时。初始化阶段完成连接检查和 migration，失败时显式返回稳定 Persistence 错误，不回退到 SQLite/File。

生产连接通过 `NEXUM_POSTGRES_URL` 注入，再由 Runtime 显式传给 `createPostgresPersistence({ databaseUrl })`；连接串不写入仓库、不出现在日志或错误响应中。集成测试通过独立的 `NEXUM_TEST_POSTGRES_URL` 注入，不能指向生产库。用户负责准备数据库、schema 和账号，Nexum 负责在启动时创建和升级自己的 `nexum_*` 表。

Runtime 停止后拒绝新的数据库工作，等待有限时间内的 in-flight 操作，再关闭池。连接池选项不包含凭据日志输出。

### 4. 事务和并发控制

- 每个 Store 的单项写入使用一个数据库事务。
- Execution claim 使用唯一 execution ID 和条件状态变更，重复 claim 返回现有记录或稳定冲突。
- Interaction 使用 request ID 主键实现重复保存幂等。
- 同一 Session 的 event sequence 通过 `nexum_event_sequence` 行级锁原子递增；不同 Session 不共享序号锁。
- Event 使用 `(session_id, sequence)` 和 `event_id` 唯一约束，数据库约束作为最后一致性边界。
- Session 删除在一个事务内删除相关热路径记录和冷数据记录；EventHub 的进程内订阅清理在数据库事务成功后执行。
- 同一 Session 的执行并发仍由现有 Core/Application 负责；PostgreSQL 适配器不把数据库锁当作分布式执行所有权。

### 5. 迁移机制

使用 `nexum_schema_migrations` 保存已完成 migration。每个 migration 有稳定版本和 checksum，在事务中执行；启动时按顺序补齐缺失版本。数据库版本高于适配器支持版本时 fail closed。首版 schema 使用显式列、JSONB payload、外键/唯一约束和高频查询索引。

默认启动流程是连接检查、migration 锁、版本/checksum 校验、事务迁移、释放锁、组装 Store。用户不需要手工创建 Nexum 表，也不允许手工修改 migration 记录。若生产 Runtime 账号没有 DDL 权限，部署流程可以提前执行同一套 migration，但 Runtime 仍必须校验版本和 checksum。首次建表所需的 DDL 权限应与日常 Runtime 读写权限分离。

首版表职责固定为：`nexum_schema_migrations`、`nexum_session`、`nexum_message_history`、`nexum_interaction`、`nexum_execution`、`nexum_event_sequence`、`nexum_event`、`nexum_session_tool_binding` 和 `nexum_record`。其中 `nexum_record` 只承载受控 namespace 的低频 JSONB 数据；模型和 MCP 凭据仍走独立凭据边界，不因使用 PostgreSQL 而允许普通配置读取明文凭据。

### 6. 测试与压测

单元测试覆盖 mapping、边界校验和错误分类；需要数据库语义的测试使用真实 PostgreSQL，连接串通过 `NEXUM_TEST_POSTGRES_URL` 显式注入。测试不会连接生产地址，也不使用全局共享的可变数据库。

集成测试验证首次迁移、重复迁移、重启恢复、未来 schema 拒绝、并发 sequence、Execution claim、原子删除和连接失败。压测使用 50 个独立 Session 并发写入，记录吞吐、P50/P95/P99、连接池等待、事务失败和数据完整性，不以未经环境校准的绝对 QPS 作为唯一通过条件。

## Risks / Trade-offs

- [消息快照写放大] 当前 MessageStore 每次保存完整 history；先保持 Port 兼容并通过压测确认成本，若成为瓶颈再单独设计追加式消息变更。
- [单进程事件订阅] PostgreSQL 只负责事件持久化，实时订阅仍是进程内；多副本部署需要后续增加 LISTEN/NOTIFY 或外部事件总线，不在本次范围。
- [驱动运行时差异] Bun 与 PostgreSQL 客户端的连接/关闭行为需要真实集成测试验证；驱动细节封装在适配器内，避免扩散到 Core。
- [迁移锁和大表升级] 首版只创建新表和索引，不做大规模 backfill；后续迁移必须考虑在线索引、锁等待和滚动部署兼容。
- [数据库容量] 有界连接池限制并发连接，但不能保证数据库资源无限；压测结果需要记录连接池和数据库容量余量。

## Migration Plan

1. 增加 PostgreSQL 包、迁移器和首次 schema；不改变现有默认 persistence。
2. 在启用 PostgreSQL 的 Runtime 启动阶段执行连接检查和迁移。
3. 先使用独立 PostgreSQL 数据库运行集成测试和压测，不迁移现有 SQLite 文件。
4. 部署时通过运行时配置选择 PostgreSQL；旧的 File/Memory/SQLite 组合保持可用。
5. 若需要回滚，停止使用 PostgreSQL 组合并切回已验证的旧组合；PostgreSQL 数据保留，不执行破坏性回滚 migration。
