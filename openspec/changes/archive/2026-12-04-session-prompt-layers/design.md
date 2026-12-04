# Design

## Context

现有 Runtime 已有 `NexumRolePromptStore`，它持久化一个全局默认角色提示词，并在 Coding Loop 每次组装模型请求时以 `runtime:default-role` 临时注入。Session 当前持久化名称、目录、状态、模式和 Prompt Profile；文件、内存、SQLite Store 都通过同一个 `SessionRecord` 端口读写。canonical 消息历史已经明确排除默认角色提示词、Skill 和项目上下文等临时内容。

本变更沿用这些边界：全局层复用 `rolePrompt`，会话层增加 `sessionPrompt`，两者都不进入消息历史。

## Goals / Non-Goals

**Goals:**

- 让 Session 创建、查询、更新和 Fork 能携带 `sessionPrompt`。
- 在每次模型执行边界读取全局角色提示词与 Session 提示词，并保持全局在前、Session 在后的顺序。
- 让文件、内存和 SQLite Session Store 兼容旧数据并持久化新字段。
- 保持当前执行的提示词快照稳定，更新后的值从下一次执行生效。
- 复用现有稳定 Session 资源 API 和 Client 类型，避免新增重复管理入口。

**Non-Goals:**

- 不新增用户、项目或 workspace 级提示词作用域。
- 不增加“覆盖全局提示词”模式；Session 提示词始终是追加层。
- 不把提示词写入 canonical history，也不修改 `promptProfile.systemPrompt` 的公开边界。
- 不允许 Agent 通过 Tool 修改全局或 Session 提示词。
- 不改变权限、工具、Agent 模式和内置运行时约束的实际强制逻辑。

## Decisions

### 复用现有全局角色提示词

全局提示词直接使用现有 `NexumRolePromptStore` 和 `/api/nexum/role-prompt` 管理面。这样可以保留已有文件/SQLite 持久化、reset 语义、32,000 字符校验和客户端能力，不产生两个含义重叠的全局字段。

备选方案是新增 `GlobalPromptStore`。它会复制现有存储与 API 逻辑，并造成用户无法区分两个全局提示词，因此不采用。

### Session 字段和更新入口

在 `SessionRecord`、协议 `NexumSession`、创建输入和更新输入中增加可选 `sessionPrompt?: string`；更新输入允许 `null` 表示清空。现有 `PUT /api/nexum/session/{sessionID}` 扩展为接受 `name` 和 `sessionPrompt` 的部分更新，至少提供一个字段，保留现有名称更新调用兼容性。

创建接口 `POST /api/nexum/session` 接受可选 `sessionPrompt`。Server 在 HTTP 边界校验未知类型、空值和最大长度，Core/Store 接收已规范化的值。空白字符串统一转为未设置；非法输入不得写入部分 Session。

### 模型上下文组装

Coding Loop 已在运行开始时读取 Session 快照。组装临时 system message 时增加一个带 `sourceID: "session:prompt"` 的消息；仅在 Session 提示词存在时注入。注入顺序保持为：内置/运行时约束、全局角色提示词、Session 提示词、其他动态上下文。权限和工具执行仍由代码路径强制，不依赖提示词顺序提供安全性。

`sessionPrompt` 不加入 `canonicalHistory`，并纳入临时 source ID 去重/压缩清理集合，避免上下文压缩后重复落盘或重复注入。全局提示词和 Session 提示词均在每次新的、继续的、恢复的模型执行中重新注入。

### 持久化与 Fork

文件 Store 的 `migrateSession` 对旧记录缺失字段按未设置处理；内存 Store 直接保留可选字段；SQLite 当前以安全 Session 记录载荷持久化，因此只需让 Session 序列化/反序列化携带字段，不改变已有数据库版本。

Fork 创建时复制源 Session 的 `sessionPrompt`，但不复制全局提示词快照、事件、执行声明或交互状态。Fork 之后模型执行读取当时最新的全局角色提示词。

### API 文档与协议边界

更新 `apis/nexum.md` 现有 Nexum 模块文档，补充创建、更新、列表/查询和 Fork 的 `sessionPrompt` 契约、错误和示例。公开 Session 可以返回用户自己设置的 `sessionPrompt`；内部 `promptProfile.systemPrompt` 仍不得返回。

## Risks / Trade-offs

- [Risk] Session 提示词可能与全局或项目指令冲突 → 保持内置运行时和权限代码独立强制，并在文档中说明两层只提供模型指导。
- [Risk] 更新发生在运行中 → Coding Loop 使用运行开始时的 Session 快照，更新只影响下一次执行，避免半轮执行前后语义变化。
- [Risk] 旧持久化记录缺少字段 → 所有 Store 以可选字段读取，旧记录按未设置兼容，不做破坏性迁移。
- [Risk] Session 列表携带长提示词增加响应体 → 当前限制为 32,000 字符；后续若 UI 需要可拆分详情接口，本变更不引入额外作用域。

## Migration Plan

1. 先发布兼容字段和 Store 读取逻辑；旧 Session 无需迁移即可继续运行。
2. 新建或更新 Session 时按版本 1 的现有 JSON/SQLite 载荷保存 `sessionPrompt`。
3. 部署后重启验证文件和 SQLite Store 能恢复新字段；回滚代码时未知的可选字段会被旧代码忽略，不影响既有 Session 基础字段。
