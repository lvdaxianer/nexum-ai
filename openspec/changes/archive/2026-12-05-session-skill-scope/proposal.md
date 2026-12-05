# Proposal

## Why

当前 Skill Registry 是 Runtime 全局能力，Session Tool binding 也能按 Session 隔离，但 Skill 正文的激活仍然只作用于单次 Prompt。用户需要在一个 Session 中持续启用 Skill，同时保持其他 Session 不受影响，并且在 Runtime 重启后恢复该状态。

## What Changes

- 新增抽象的 Session Skill binding Port，保存当前 Session 启用的 Skill 元数据。
- 每次模型请求前合并全局 Skill 与当前 Session Skill，并按 Skill digest 重新校验。
- 保留显式 `@skill` 的单次 Prompt 激活语义，不引入项目或 workspace 作用域。
- 将 Session Skill binding 接入 Memory、File、SQLite 和 PostgreSQL Persistence 组合。
- Session 删除时清理对应的 Session Skill binding。
- 更新 Protocol、Server、Client、Surface 和中英文能力文档，提供 Session Skill 查看、绑定和解绑能力。

## Capabilities

### New Capabilities

- `session-skill-binding`: 按 Session 持久化、恢复、校验和管理已启用的 Skill。

### Modified Capabilities

- `headless-skill-invocation`: Skill 解析同时支持当前 Session 已绑定 Skill 与单次显式 Skill。
- `headless-session-history`: Session Skill 状态从独立 binding Port 恢复，不写入 Skill 原文或普通消息历史。
- `persistence-adapters`: 所有 Persistence 组合实现 Session Skill binding Port，并保持抽象边界。

## Impact

- Core：新增 Session Skill binding 数据结构和抽象 Port。
- Application：合并全局/Session Skill，处理 binding 生命周期和 digest reconcile。
- Persistence：Memory、File、SQLite、PostgreSQL 增加对应 Store 实现和恢复测试。
- Protocol/Server/Client/Surface：增加 Session Skill 查询、绑定、解绑契约。
- Documentation：更新 Skill 能力、Persistence、Session 和模块文档；不保存 Skill 源文件、Provider 函数、连接对象或凭据到数据库。
