# Proposal

## Why

当前 SQLite 适合单进程本地持久化，但在一个 Server 进程同时运行约 50 个会话时，状态、消息、执行记录和事件会持续并发写入。需要一个使用 PostgreSQL 连接池和按 Session 隔离写入路径的持久化适配器，提升吞吐、并发稳定性和生产部署能力。

## What Changes

- 新增 `@nexum/persistence-postgres`，提供完整的 PostgreSQL `NexumPersistence` 组合。
- 为高频 Session、消息、Interaction、Execution、Event 和 Session Tool binding 使用结构化表、约束和索引。
- 为低频配置数据提供有界的 JSONB 记录存储。
- 增加可追踪、可重复执行、支持未来版本拒绝的 PostgreSQL schema migration。
- 增加有界连接池、连接/查询/事务超时和 graceful close 配置。
- 保持现有 Core Store/Port 语义、Session 隔离、事件回放和原子删除行为。
- 增加真实 PostgreSQL 重启恢复、并发写入和连接故障测试，以及 50 Session 压测基线。
- 不新增会话默认 Skill 或会话级 Skill 配置能力。

## Capabilities

### New Capabilities

- `postgres-persistence`: 提供面向生产并发写入的 PostgreSQL 持久化组合、迁移、连接池、Store 实现和恢复语义。

### Modified Capabilities

无。现有 `persistence-adapters` 的端口抽象和组合边界保持不变。

## Impact

- 新增 `packages/nexum-persistence-postgres` workspace 包及 PostgreSQL 驱动依赖。
- 修改 Application Runtime 的持久化组合选择和公开导出类型。
- 新增 PostgreSQL migration、Store、连接生命周期和集成测试。
- 可能新增 PostgreSQL 测试连接串环境变量；测试和本地配置不得指向生产数据库。
- 不修改 HTTP API、Protocol 或 Client 生成文件。
