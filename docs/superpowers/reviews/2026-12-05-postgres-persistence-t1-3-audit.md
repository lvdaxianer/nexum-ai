# PostgreSQL Persistence T1.3 Audit

## Task boundary

任务 1.3 只实现 schema migration runner、migration lock、版本/checksum 校验和
首版 `nexum_*` 表结构；不实现 Store、Event 业务语义或 Runtime 组合接入。
迁移语句在同一事务内顺序执行，避免部分 schema 提交。

## Evidence

- RED：新增 migration tests 在缺少 `src/migrations.ts` 时按预期失败。
- GREEN：不配置测试数据库时 `bun run --cwd packages/nexum-persistence-postgres test`
  通过，5 tests / 0 fail。
- Real PostgreSQL：使用 `NEXUM_TEST_POSTGRES_URL` 验证首次建表、重复迁移保留
  JSONB record、未来版本拒绝和 checksum 篡改拒绝，9 tests / 0 fail。
- Focused typecheck：`bun run --cwd packages/nexum-persistence-postgres typecheck` 通过。
- Lint：`bun run lint -- packages/nexum-persistence-postgres` 通过。
- OpenSpec：`openspec validate postgres-persistence --strict` 通过。
- Diff hygiene：`git diff --check` 通过；migration tests 使用随机 key 并在 finally
  清理，不向数据库遗留测试 record 或未来版本记录。

## Domain review

- Backend reliability：migration 使用事务和 advisory transaction lock；版本只能向前
  应用；未知版本和 checksum 不一致均 fail-closed；首版表包含 Session、消息、交互、
  执行、事件序列、事件、Tool/Skill binding、JSONB record 及必要索引。
- Code review：SQL 只来自适配器内置静态 migration，动态值使用 tagged query 参数化；
  错误消息不暴露数据库连接信息；公开方法包含中文多行 JSDoc。
- REST API documentation：不适用，本任务未新增或修改 HTTP route。
- Project hygiene：不适用，本任务未新增环境变量、基线文件或工具产物。

## Audit result

任务 1.3 的范围、验收标准、测试证据和领域门禁均通过，可以标记完成并提交。
