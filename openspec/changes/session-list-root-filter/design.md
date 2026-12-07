# Design

## 目标

让系统严格区分顶级 Session 与子 Session：左侧顶级 Session 列表不展示 child，但 child 仍然是可恢复、可查询、可从子代理目录打开的独立 Session。

## 方案

`nexum_subagent` 的 `parent_session_id -> child_session_id` 关系是唯一层级事实。为 `NexumSubagentStore` 增加 `listChildSessionIDs()` 查询能力，由每种持久化适配器按自身数据结构高效返回 child ID 集合：PostgreSQL 使用索引列查询，SQLite 使用记录表过滤，文件/内存 Store 使用内存记录过滤。

Server 生成顶级列表时先读取 `sessionService.list()`，再读取 child ID 集合并过滤匹配项。该过滤只作用于列表投影，不改变 `sessionService.list()` 的内部语义，避免影响子代理恢复扫描和已知 child Session 的 `get/state/messages/events` 访问。响应字段不增加、不删除，因此不需要 Protocol 或 Client 代码生成。

## 一致性与边界

- 不使用相同目录、名称前缀或 Session 状态作为层级判断条件。
- 缺少父子目录记录的历史 Session 默认为顶级，避免误隐藏普通 Session。
- 关系表中存在但 Session 行已删除的 child ID 只会被忽略，不影响其他列表项。
- 列表过滤是只读投影，不持有删除或运行锁；删除和子代理生命周期仍由现有边界负责。

## 测试

- Server API 测试：同一目录创建父/子 Session 并写入父子目录，`GET /api/nexum/session` 只返回父 Session。
- PostgreSQL Store 测试：`listChildSessionIDs()` 返回 child ID，且不包含无关 Session。
- 适配器类型检查、Server 聚焦测试、OpenSpec strict 和根目录 `bun run check`。
