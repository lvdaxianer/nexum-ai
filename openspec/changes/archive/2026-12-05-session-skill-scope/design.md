# Design

## Context

当前 `NexumSkillRegistry` 负责 Runtime 全局 Skill 的发现、校验和来源注册；`NexumSkillInvocationPort` 负责显式 Skill 的权限审批与 `SKILL.md` 临时注入；`NexumSessionToolRuntime` 已通过抽象 Store 按 Session 保存 Tool binding。Session 记录本身没有 Skill 状态字段，Persistence 组合已经为 Skill 注册和 Session Tool binding 提供独立 Port。

## Goals / Non-Goals

**Goals:**

- 增加独立的 Session Skill binding Port 和元数据模型。
- 在 Core/Application 中合并全局 Skill、Session 已启用 Skill 和当前 Prompt 的显式 Skill。
- 在 Memory、File、SQLite、PostgreSQL 适配器中保持同一 Port 语义。
- 让 Session Skill 在 Runtime 重启后恢复，并在 Registry digest 变化时重新校验。
- 提供 Session Skill 的查询、启用、禁用能力，并清理 Session 删除后的 binding。

**Non-Goals:**

- 不增加项目或 workspace 作用域。
- 不把 Skill 源文件复制到数据库或消息历史。
- 不持久化 Provider 函数、连接对象、执行句柄或凭据。
- 不改变全局 Skill 注册和显式 `@skill` 的既有来源语义。
- 不把 PostgreSQL 连接、SQL 类型或 SQLite API 引入 Core/Application。

## Decisions

### 1. 使用独立 Session Skill binding Port

在 Core 定义 `NexumSessionSkillBinding` 和 `NexumSessionSkillBindingStore`，Store 提供按 Session 查询、替换当前 binding 和删除 Session binding 的能力。binding 保存 `sessionID`、`skillID`、`skillDigest`、`status` 和 `updatedAt`。

选择独立 Store 而不是把 Skill ID 塞入 `SessionRecord`，因为 Skill 状态是可变集合，需要独立的替换、校验和删除语义，也要避免 Session 领域模型依赖 Skill Registry 细节。

### 2. 由 Application 组合 Store 与 Skill Invocation

Application 负责把 Persistence 提供的 Session Skill binding Store 传给 Skill Invocation 或等价的 Session Skill resolver。Core 只依赖 Port；Application 在请求前读取 binding、查询 Registry、过滤非 ready Skill，并把当前有效 Skill 交给 Invocation。显式 Skill 与 Session Skill 按 Skill ID 去重，显式 mention 优先保留历史可见的 mention 元数据。

备选方案是把 binding 直接写入 `SessionRecord`，但这会把动态 Skill 集合和 Session 生命周期耦合在一个记录中，且不利于所有适配器保持独立事务语义，因此不采用。

### 3. 区分显式 Skill 与 Session Skill 来源

显式 `@skill` 继续写入用户消息中的 Skill reference；Session 自动恢复的 Skill 只进入本次模型上下文，不写入 canonical 用户消息。内部 Skill attachment 使用来源标记区分两者，避免为自动恢复的 Skill 构造虚假的 mention 范围。

### 4. 所有适配器实现相同 Port

Memory 使用进程内 Map，File 使用独立 JSON 文件，SQLite 使用现有数据库记录/事务边界，PostgreSQL 沿用其适配器的表或 JSON 记录边界。所有实现都必须校验目标 Session、复制数组/对象、保持替换原子性，并只返回安全元数据。

PostgreSQL 当前仍是未完成的适配器骨架；本变更会同步其 Persistence 契约和 Session Skill 存储边界，只有在该适配器具备可运行 Store 时才把它作为运行时恢复验收项，不用 Core/Application 绕过抽象直接访问 PostgreSQL。

### 5. 使用现有 API 风格增加 Session Skill 控制面

增加按 Session 的 list/enable/disable 操作，路由和 Client 方法只传 Skill ID、Session ID 及安全摘要。启用操作复用 `skill.use` 权限边界；禁用只修改 binding，不删除全局 Skill 源。列表返回当前 binding 状态与 Registry 安全摘要的合并结果。

## Risks / Trade-offs

- [Risk] Skill 在两个请求之间刷新或失效。→ 每次模型请求前比较 Registry 状态和 digest；失效 Skill 不注入并保留安全 unavailable 状态。
- [Risk] Session Skill 与显式 Skill 重复注入。→ 按 Skill ID 在 Invocation 边界去重，显式 mention 优先。
- [Risk] 适配器忘记实现新增 Port。→ 扩展 `NexumPersistence` 组合类型，并为 Memory、File、SQLite、PostgreSQL 分别增加编译和恢复测试。
- [Risk] binding 中泄露 Skill 内容或凭据。→ Port 类型只允许身份、digest、状态和时间等元数据；适配器读取边界做结构校验，事件和 API 只返回安全摘要。

## Migration Plan

1. 先发布兼容的 Core Port、Application 解析和各适配器 Store；旧数据库/文件没有 Session Skill binding 时按空集合读取。
2. 再接入 Server/Client/Surface 控制面；已有显式 `@skill` 请求无需迁移。
3. SQLite 通过现有幂等 schema/record 初始化自动获得新存储能力；File 通过缺失文件或缺失字段兼容为空。
4. 回滚时保留未知的 binding 数据，旧 Runtime 忽略新 namespace/文件，不改写旧消息历史。
