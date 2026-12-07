# 顶级 Session 与子 Session 列表过滤实施计划

**目标：** 根据持久化父子关系区分 Session 层级，让顶级列表只展示父 Session。

**架构：** `NexumSubagentStore.listChildSessionIDs()` 提供统一的 child ID 索引查询，Server 只在 `GET /api/nexum/session` 的列表投影中过滤 child，不改变内部 Session Store 或 child 访问能力。

## Task 1：先写列表回归测试

- [x] 在 `packages/nexum-server/test/server.test.ts` 创建父/子 Session 和目录关系。
- [x] 运行测试确认当前 API 错误地返回父子两条记录。

## Task 2：实现层级查询和顶级列表过滤

- [x] 扩展 Core 子代理 Store 端口，并实现内存、文件、SQLite、PostgreSQL 四种适配器。
- [x] 在 Server 列表投影中按 child ID 集合过滤，保留 child 的独立查询能力。
- [x] 为 PostgreSQL Store 增加 child ID 查询回归断言。

## Task 3：验证与审计

- [x] 运行 Server 和 PostgreSQL 聚焦测试。
- [x] 运行类型检查、OpenSpec strict、根目录 `bun run check` 和 `git diff --check`。
- [ ] 完成后端可靠性、代码审查和计划一致性审计，提交并集成到 `develop`。
