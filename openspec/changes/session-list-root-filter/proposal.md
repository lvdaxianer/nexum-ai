# Proposal

## Why

子代理会创建独立的 child Session，并通过 `nexum_subagent` 持久化父子关系。当前 `GET /api/nexum/session` 直接返回全部 Session，因此同一个项目的父 Session 和多个子 Session 会同时出现在左侧顶级 Session 列表中，用户会误以为项目被重复创建。

## What Changes

- 为子代理 Store 增加按关系读取全部 child Session ID 的能力。
- 顶级 Session 列表只返回不属于任何父 Session 的记录；不根据目录、名称或状态猜测层级。
- 子 Session 仍保留独立历史、事件和状态，并继续通过父 Session 的子代理面板打开和控制。
- 保持现有 Session 响应字段和单 Session 查询接口不变。

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `headless-session-control`: Session 列表明确只展示顶级 Session。
- `subagent-runtime`: 父子关系作为区分顶级与子 Session 的唯一持久化事实，child 仍可被独立打开。

## Impact

- 影响 Core 的 `NexumSubagentStore` 查询端口、内存/文件/SQLite/PostgreSQL 适配器和 Server 列表投影。
- 不创建新 HTTP 路由，不改变 child Session 的历史和生命周期。
- 旧数据只要存在 `nexum_subagent` 父子关系，就会在下一次列表请求中自动正确分类。
