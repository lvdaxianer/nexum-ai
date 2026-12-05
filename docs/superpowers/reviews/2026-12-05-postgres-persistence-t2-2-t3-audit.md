# PostgreSQL Persistence T2.2/T3 审计

- 日期：2026-12-05
- 范围：Session Tool/Skill binding、事件历史、序列分配、回放订阅、Session 原子删除
- 结论：通过

## 验证证据

- `NEXUM_TEST_POSTGRES_URL=... bun run --cwd packages/nexum-persistence-postgres test`：11 pass，0 fail。
- `bun run --cwd packages/nexum-persistence-postgres typecheck`：通过。
- `git diff --check`：通过。
- 真实 PostgreSQL 验证了并发事件序列 1/2、事件回放、binding replace/list，以及事务内删除 Session 和子资源。

## 边界检查

- Session Tool/Skill binding 只保存 metadata，不保存执行函数、连接对象、凭据或 Skill 源文本。
- 事件序列通过 `nexum_event_sequence` 的冲突更新在数据库事务内分配；事件历史按 Session 保留最近 256 条。
- Event Hub 启动时加载历史，订阅支持 `afterSequence` 和 `afterEventID` 回放，实时事件只通知当前进程订阅者。
- 原子删除先删除 FK 子表和 Session payload 记录，再删除 Session 根行，事务失败整体回滚。
- 连接串、密码和驱动原始错误不进入日志或测试提交。
