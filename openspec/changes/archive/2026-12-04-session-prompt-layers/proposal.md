# Proposal

## Why

Nexum 已经支持持久化的全局默认角色提示词，但所有 Session 只能共享这一个提示词，无法为不同会话补充不同的工作方式、输出格式或角色约束。现在需要在保留全局提示词的基础上增加可持久化的 Session 提示词，让每个会话可以独立追加上下文。

## What Changes

- 复用现有全局 `rolePrompt` 作为所有 Session 的全局提示词。
- 为 Session 增加可选的 `sessionPrompt` 字段，并支持创建、读取、更新、清空和持久化。
- 每次模型请求临时注入全局提示词和当前 Session 提示词；两者不写入 canonical 消息历史。
- 规定全局提示词先于 Session 提示词生效，Session 提示词只追加、不覆盖全局提示词。
- Fork Session 时复制源 Session 的提示词；全局提示词仍由运行时当前值提供。
- 扩展协议、Client、Server、文件/内存/SQLite 持久化和相关测试。
- 保持现有内部运行时提示词、权限策略、Agent 模式约束和 `promptProfile.systemPrompt` 的隐藏边界不变。

## Capabilities

### New Capabilities

- `session-prompt`: 为单个 Session 管理、持久化和临时注入会话提示词。

### Modified Capabilities

- `headless-session-control`: Session 创建、查询和更新接口返回并管理 `sessionPrompt`。
- `headless-session-fork`: Fork 保留源 Session 的 `sessionPrompt`。
- `headless-session-history`: 会话提示词作为临时 system context，不进入 canonical 消息历史。

## Impact

- 受影响包：`nexum-protocol`、`nexum-core`、`nexum-persistence`、`nexum-persistence-file`、`nexum-persistence-memory`、`nexum-persistence-sqlite`、`nexum-server`、`nexum-client`。
- 受影响 API：Session 创建、Session 更新、Session 查询/列表、实验性 Fork；新增 Session 提示词管理接口。
- 受影响运行时：Coding Loop 的 system message 组装和 Session 快照读取。
- 不新增外部运行时依赖，不修改已有全局角色提示词的存储格式。
