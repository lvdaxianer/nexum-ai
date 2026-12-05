# Tasks

## 1. PostgreSQL 包与数据库基础设施

- [x] 1.1 新增 `@nexum/persistence-postgres` workspace 包、Bun 兼容 PostgreSQL 驱动、公开导出和基础 README；验证包清单、依赖方向和 `bun run --cwd packages/nexum-persistence-postgres typecheck` 通过。
- [x] 1.2 实现有界连接池、连接/查询/事务超时、graceful close 和稳定 Persistence 错误；添加连接失败、超时和关闭测试，验证测试不输出连接串凭据。
- [x] 1.3 实现 schema migration runner、版本/ checksum 检查和首版 PostgreSQL schema；添加首次迁移、重复迁移、未来版本拒绝测试，验证 migration 可重复执行且不丢数据。

## 2. 热路径 Store

- [x] 2.1 实现 Session、Message、Interaction 和 Execution PostgreSQL Store；为状态转换、快照保存、重复 interaction、并发 execution claim/settle 和重启恢复添加真实数据库测试。
- [ ] 2.2 实现 Session Tool binding PostgreSQL Store 和热路径索引/约束；验证 Session 隔离、replace 语义、revision、删除清理和不持久化执行函数/连接/凭据。
- [x] 2.3 更新 PostgreSQL 包文档，说明连接配置、数据边界、MessageStore 快照语义和测试数据库要求；验证文档示例与公开导出一致。

## 3. Event 与原子清理

- [ ] 3.1 实现 PostgreSQL Event history、按 Session 原子 sequence 分配、游标 replay 和进程内订阅恢复；添加并发 sequence、重启 replay、event ID 去重和错误边界测试。
- [ ] 3.2 实现 PostgreSQL persistence 的 atomicDelete，覆盖 Session、消息、交互、执行、事件、binding 和 record；验证任一删除步骤失败时事务回滚且其他 Session 不受影响。

## 4. Runtime 组合接入

- [ ] 4.1 将 PostgreSQL persistence 接入 Application Runtime 组合和公开导出，保持 Memory/File/SQLite 默认行为不变；添加 Runtime 选择 PostgreSQL 的组合测试并验证 Core/Application 无驱动分支。
- [ ] 4.2 完成环境配置和项目卫生同步：新增测试连接串模板/说明但不提交真实凭据，运行 `project-hygiene` 检查并验证 `.gitignore`、`.env.example` 和依赖清单一致。

## 5. 并发验收与全量验证

- [ ] 5.1 添加真实 PostgreSQL 50 Session 并发写入压测，覆盖 Session、消息、Execution、Interaction、Event 和 binding；验证无丢失、重复、跨 Session 污染、死锁或连接泄漏，并记录 P50/P95/P99 和连接池占用基线。
- [ ] 5.2 运行 PostgreSQL 包 focused tests、相关 Application/Core tests、文档检查和仓库级 `bun run check`；完成 plan-implementation consistency、backend reliability、code-review-spec 和 per-task audit 证据。

## Workflow follow-up

- 归档已完成的 OpenSpec change，并验证归档后的主规格和集成分支包含全部任务。
