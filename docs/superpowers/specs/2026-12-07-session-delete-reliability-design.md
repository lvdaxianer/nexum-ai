# Session 删除可靠性设计

## 目标

修复 PostgreSQL 运行时部分 Session 删除请求长期停留在“删除中”的问题，让删除在成功、运行冲突、数据库锁竞争和存储失败时都能进入明确终态。

## 方案

- PostgreSQL 原子删除事务开始时设置事务级 `lock_timeout`。
- 先删除 Session 根记录，使用已有外键级联清理关联表，再清理无外键的 `nexum_record`。
- 保持现有 DELETE 路由和成功响应；前端仅在成功后更新列表，失败时恢复 busy 状态并保留当前 Session。

## 验证

- 先添加 PostgreSQL 删除顺序与锁等待边界的失败测试，再实现最小改动。
- 运行 PostgreSQL Persistence 删除相关测试、Core/Server Session 生命周期测试、受影响包类型检查和仓库级 `bun run check`。

## 范围

不引入异步删除队列、软删除、公开 API 变更或数据库迁移；不删除工作目录和其他 Session 数据。
