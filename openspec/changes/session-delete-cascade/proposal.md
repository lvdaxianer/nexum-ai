# Proposal

## Why

删除父 Session 后，PostgreSQL 目前只删除父 Session 自身；子 Session 仍保留在 `nexum_session` 中。页面刷新重新请求列表时，这些子 Session 会再次出现，造成用户误以为删除失败。

## What Changes

- 删除父 Session 时，在同一事务中识别并删除其全部后代 Session。
- 为父子 Session 级联删除补充消息、事件、交互、执行声明、Skill/Tool binding、子代理关系和无外键记录的清理。
- 若待删除父子树中存在运行中 Session 或活动执行声明，整体拒绝删除并保持数据不变。
- 保留工作目录和全局模型配置不变。
- 增加 PostgreSQL 持久化回归测试，覆盖子 Session 不残留和运行保护。

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `headless-session-control`: 删除父 Session 时同时删除其后代 Session，刷新后的列表不得重新出现已删除的 Session。
- `persistence-adapters`: PostgreSQL 的 Session 删除必须在单一事务中覆盖完整 Session 树及其全部 Nexum 持久化状态。

## Impact

- 影响 `packages/nexum-persistence-postgres/src/delete.ts` 及其测试。
- 不修改 HTTP 路由、Client 公共接口或工作目录内容。
- 当前 PostgreSQL 数据库需要在运行中的子 Session 结束或取消后执行一次清理。
