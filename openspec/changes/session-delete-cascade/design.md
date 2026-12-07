# Design

## 目标

修复 PostgreSQL 中父 Session 删除后子 Session 残留并在页面刷新时重新出现的问题，同时保持删除请求的原子性、运行保护和工作目录保留语义。

## 方案

将 `atomicDeletePostgresSession` 扩展为事务内的父子 Session 删除：先在同一事务中锁定并递归收集 `nexum_subagent` 的全部后代 Session ID，校验目标集合没有活动执行声明，然后按 Session ID 集合删除所有外键表和无外键 `nexum_record` 记录，最后删除 `nexum_session` 根记录。即使未来出现嵌套子代理，也不会留下更深层的 Session 残留。

删除范围不包含工作目录、全局模型配置或其他无关 Session。Core 负责入口状态检查，PostgreSQL 事务进一步检查整棵删除树的活动执行声明，并保留有限 `lock_timeout`，确保并发写入不会让页面永久等待。

## 测试

- 使用真实 PostgreSQL 测试：创建父子 Session、消息和子代理目录，删除父 Session 后验证父子 Session 都不存在，其他 Session 仍存在。
- 创建运行中子 Session 或活动执行声明，验证删除返回冲突且父子数据都保留。
- 运行 PostgreSQL persistence 聚焦测试、`typecheck`、根目录 `bun run check` 和 `git diff --check`。

## 风险与恢复

- 级联删除是不可逆的 Nexum 元数据删除，但不触碰用户工作目录；UI 已有显式确认。
- 事务中任意 SQL 失败时 PostgreSQL 回滚全部删除，用户可在修复锁竞争后重试。
