# PostgreSQL Persistence T2.1 审计

- 日期：2026-12-05
- 范围：Session、Message、Interaction、Execution 四个核心状态 Store
- 结论：通过

## 验证证据

- `NEXUM_TEST_POSTGRES_URL=... bun run --cwd packages/nexum-persistence-postgres test`：10 pass，0 fail。
- `bun run --cwd packages/nexum-persistence-postgres typecheck`：通过。
- `git diff --check`：通过。
- 真实 PostgreSQL 验证了 JSONB 快照读写、重复 Interaction upsert、启动时 pending Interaction 孤儿化、并发 Execution claim 得到 attempt 1/2、settle 和按 Session 删除。

## 边界检查

- SQL 值均通过 PostgreSQL.js 参数绑定；`sql.unsafe` 仅接收适配器内部固定的表名、列名和排序片段。
- Execution claim 在单事务内使用唯一键冲突更新和行锁，避免并发读取-写入造成重复 attempt。
- Interaction 启动恢复同时更新结构化状态列和 JSONB payload，避免索引与领域快照分裂。
- Session 读取兼容历史记录缺失 `mode` 的情况，并按当前 Core 约定补齐为 `build`。
- 列表查询使用有界读取，超过 10,000 条返回稳定 `record_limit` 错误，避免无界内存增长。
- 敏感 Interaction 展示字段沿用 SQLite 的脱敏规则。

## 仍待后续任务

- 运行时组合、环境变量解析和 public composition 由 T4 完成。
- Session Tool Binding、事件历史、原子删除和负载验证不属于本任务范围。
