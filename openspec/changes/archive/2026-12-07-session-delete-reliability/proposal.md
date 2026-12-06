# Proposal

## Why

部分 Session 删除请求在 PostgreSQL 运行时会长期停留在“删除中”，页面无法判断请求是仍在执行、等待数据库锁还是已经失败。删除是不可逆的核心操作，当前反馈会让用户重复等待或刷新后无法确认结果，因此需要补齐有限等待和稳定恢复路径。

## What Changes

- 让 PostgreSQL Session 删除在数据库锁竞争或后台执行仍未结束时有明确、有限的终态，不再无限等待。
- 删除前识别仍在运行的 Session，返回现有的稳定冲突错误；数据库删除事务增加可控的锁等待边界。
- 保持删除成功后清理 Session 关联消息、事件、交互、执行、绑定和记录，同时不删除工作目录及其他 Session。
- 页面在删除失败、超时或冲突时停止忙碌态，保留可重试的操作和 caller-safe 提示。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `headless-session-control`: Session 删除操作必须在有限时间内返回成功或稳定失败状态；页面不得因删除请求异常或超时永久保持忙碌态。
- `persistence-adapters`: PostgreSQL 组合删除 Session 关联持久化状态时必须具备事务边界、锁等待上限和可恢复错误语义。

## Impact

- 影响 `packages/nexum-server` 的 Session DELETE 路由与删除错误映射。
- 影响 `packages/nexum-core` 的 Session 删除与执行状态协调。
- 影响 `packages/nexum-persistence-postgres` 的原子删除事务。
- 影响 `packages/nexum-test/src/main.tsx` 的删除请求状态和失败恢复。
- 不改变公开删除路由、成功响应结构或工作目录语义。
