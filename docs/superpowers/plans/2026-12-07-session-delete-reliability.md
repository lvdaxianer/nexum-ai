# Session 删除可靠性实施计划

## 文件范围

- `packages/nexum-persistence-postgres/src/delete.ts`：限定事务锁等待并调整原子删除顺序。
- `packages/nexum-persistence-postgres/test/delete.test.ts`：覆盖删除事务顺序与锁等待配置。
- `packages/nexum-core/src/index.ts`：删除前检查持久化执行声明，避免活动执行与删除并发。
- `packages/nexum-core/test/session.test.ts`：覆盖活动执行声明阻止删除。
- `packages/nexum-test/src/main.tsx`：核对并补齐删除失败后的 busy 状态恢复。
- `openspec/changes/session-delete-reliability/`：保存 proposal、spec delta、design 和任务清单。

## 任务

1. 为 PostgreSQL 原子删除添加最小失败测试，验证事务先设置本地锁等待上限，再删除 Session 根记录和无外键记录。
2. 实现事务级锁等待上限与根记录优先删除，确保任一步失败时由事务回滚。
3. 验证前端删除失败路径保持 Session、关闭 busy 状态并允许重试；只有成功响应才更新列表。
4. 运行受影响包测试、类型检查、全量 `bun run check`，完成 OpenSpec 与代码审查门禁。

## 验收标准

- PostgreSQL 删除不再无限等待数据库锁。
- 删除成功后所有 Session 关联持久化状态被清理，工作目录保留。
- 删除失败不会让前端永久停留在“删除中”。
- 其他 Session 不受影响，公开 API 契约保持兼容。
