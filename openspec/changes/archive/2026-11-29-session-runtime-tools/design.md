# Design

## Context

当前 Skill 激活端口只读取 `SKILL.md` 并产生临时 system message；Skill 摘要由 Registry 维护 digest，但尚未暴露 Tool 声明。Coding Loop 在一次执行开始时读取静态的全局 Tool definitions，后续每次模型请求沿用同一份列表。Runtime 的持久化组合由多个独立 Store 组成，Core/Application 不应知道某个 Store 使用文件、SQLite 或其他数据库。

本设计只扩展现有 Session、Skill、Tool、Event 和 Persistence 端口，不新增一个与 Coding Loop 平行的 Workflow Runtime。完整动机和边界见 `proposal.md`，需求来源见本变更下的 delta specs。

## Goals / Non-Goals

**Goals:**

- 在 `SKILL.md` frontmatter 中定义可挂载到当前 Session 的 Provider 与 Tool 名称。
- 由宿主注册通用 Provider；Provider 可以封装本地函数、MCP、HTTP 或其他远程实现。
- 让 Session Tool binding 具有当前状态、digest、revision 和安全事件，并通过抽象 Port 可恢复。
- 在每次模型请求前合并全局 Tool 与当前 Session Tool，自动反映 Skill 声明增删。
- 保持模型可见 Tool 定义、Tool call/result 消息、Session 状态和实现凭据之间的边界。
- 让文件、内存、SQLite 及后续适配器复用相同的 Core/Application 语义。

**Non-Goals:**

- 不在本变更中增加 Skill 自定义脚本执行器或让 Skill 文件直接携带任意 JavaScript。
- 不把 Provider 实现、MCP client、HTTP client、函数闭包或 secret 写入持久化数据。
- 不把完整 Tool catalog 写入 canonical message history，也不通过历史消息推断当前可用 Tool。
- 不建立独立的 Workflow Runtime 或内存 Tool loop；现有 Coding Loop 仍负责模型请求、Permission 和 Tool call/result。
- 第一阶段不增加远程 Tool binding 管理 API；Runtime/Application 内部端口先完成闭环。

## Decisions

### 1. 以 Skill frontmatter 作为声明源

Skill 的 `SKILL.md` frontmatter 增加规范化的 `tools` 数组，每项包含 `provider` 和 `names`。Registry 在边界处校验 Provider ID、Tool name、数组形状和重复项，并将规范化结果放入 `NexumSkillSummary`/`NexumSkillPackage`。源文件内容变化仍通过现有 digest 机制识别，Tool 声明变化必须导致 digest 变化。

选择 frontmatter 而不是新增 `nexum.skill.json`，因为 Skill 的 workflow、说明和可挂载能力属于同一个入口，避免双文件漂移；同时继续使用 Registry 的安全路径、状态和 digest 规则。

### 2. Core 只定义通用 Provider 与 binding 契约

Core 增加以下概念：

- `NexumSkillToolDeclaration`：规范化的 Provider ID 与 Tool names。
- `NexumSkillToolProvider`：按 `{ sessionID, skillID, names }` 懒加载并返回 `NexumToolBinding[]`。
- `NexumToolBinding`：包含模型可见 `definition` 与接收 `ToolRequest` 的 `execute`。
- `NexumSessionToolBinding`：只包含可持久化的 Session、Skill、Provider、names、digest、revision、status 和时间字段。
- `NexumSessionToolBindingStore`：按 Session 读取当前绑定、替换当前 revision、删除 Session 状态的抽象 Port。

Provider 返回的绑定必须拥有与声明一致的名字；Application 在边界校验缺失、重复和越权名称。Core 不 import 本地函数、MCP、HTTP 或数据库类型。Provider 由宿主在创建 Runtime 时注册一次，Skill 只保存 Provider ID 和 Tool names。

### 3. Session 当前状态与事件历史分离

`SessionToolBindingStore` 保存“当前可恢复状态”，EventHub 保存绑定激活、reconcile、请求、结果、失败和释放等不可逆事实。事件 payload 只包含 Session/Skill/Provider 标识、revision、Tool name 和安全错误码，不包含闭包、连接对象、凭据或完整 input。

这样刷新/回显时可直接读取当前 binding，不必把 Tool 定义伪装成历史消息；旧 revision 是否由具体 adapter 提供 audit 查询不影响当前状态 Port。Session 删除沿用现有组合删除语义清理 binding。

### 4. 每次模型请求重新解析 catalog

Coding Loop 的选项增加按 Session 解析 Tool definitions 的可选函数或等价 Resolver。每次调用 `model.prompt` 前，Application/Runtime 执行以下流程：

1. 读取全局 Tool Registry 的当前 definitions。
2. 读取 Session 当前 binding，并用当前 Skill Registry 的 digest/declaration 做 reconcile。
3. 仅对需要的 Provider/Tool 触发懒加载，得到有效 Session bindings。
4. 按稳定顺序合并全局 Tool 与 Session Tool；同名冲突由全局 Tool 优先，Session 冲突被跳过并发布安全诊断。
5. 在 Plan 模式继续使用现有 `selectAgentTools` 过滤，最终 catalog 只传给本次模型请求。

执行阶段仍通过现有 `ToolPort.execute(ToolRequest)` 进入权限、超时、取消和事件边界。Session Tool 的 dispatch 在执行前重新确认 Session binding，防止 Skill 更新后旧模型调用继续执行已移除的 Tool。单个模型请求已经开始后，其 catalog 不在中途改变；下一次模型请求使用最新状态。

### 5. Skill 变化使用 replace-and-reconcile

以 `sessionID + skillID` 为绑定聚合键。每次 Session 恢复或新模型请求前比较 persisted digest 与当前摘要：

- 仍存在的名称保留；
- 新名称加入待解析集合，下一次模型请求立即可见；
- 已移除名称标记 unavailable，不再进入 catalog，也不允许执行；
- Provider 加载失败只使对应 Tool 不可用，其他 Skill/global Tool 继续工作；
- 成功 reconcile 生成单调 revision 并原子替换当前状态。

替换操作通过 Store 的原子语义完成，避免刷新时读到半份 binding。实现不依赖 SQLite 的事务 API；SQLite 适配器、文件适配器和内存适配器各自提供等价的 replace 行为。

### 6. 适配器分层与迁移

Persistence composition 新增 `sessionToolBindingStore`。File 使用数据目录中的独立 JSON 文件，Memory 使用进程内 Map，SQLite 增加自己的表/记录映射；这些实现只位于对应 package。Application 只接收 Core Port，默认组合负责装配。已有自定义 `NexumPersistence` 调用方需要补充该字段，或者由组合工厂提供兼容默认值；不得在 Core/Application 中判断适配器类型。

### 7. 可观测性与安全边界

新增事件沿用现有 Session event 序列和 `EventSink`，事件名称使用 `skill.tools.*` 命名空间，并与现有 `skill.activated`、`tool.*` 事件保持可区分。日志和事件中的 Tool input 继续使用现有安全摘要规则；Provider 的连接失败转换成稳定错误码和 trace-safe message。Provider 永远只在需要解析或执行对应 Tool 时加载。

## Risks / Trade-offs

- **[Risk] 每次模型请求都解析 binding 会增加少量存储/Registry 读取。** → 为 Session/Skill digest 增加进程内短生命周期缓存，但缓存失效仍以持久化 revision 和 Skill digest 为准；先保持正确性，再做基准测试。
- **[Risk] 同名 Session Tool 可能与全局 Tool 冲突。** → 全局 Tool 优先、Session 冲突跳过并发布诊断，避免 Skill 覆盖宿主安全能力。
- **[Risk] Provider 在懒加载后变得不可用。** → binding 状态保留元数据但 catalog 只包含成功解析的 Tool；下一次请求允许重试加载，并通过事件说明失败原因。
- **[Risk] Skill 在模型请求期间被刷新。** → 一个 `model.prompt` 使用固定 catalog；执行前做 Session ownership 校验，变更只影响下一次模型请求，避免请求内不一致。
- **[Risk] 现有自定义 Persistence 组合因新增字段无法编译。** → 在 T1/T2 先更新 Core Port 与内置组合及契约测试，发布说明明确新增组合能力；不提供偷偷写入消息历史的降级路径。
- **[Risk] Provider 返回的定义可能与声明名称不一致。** → Application 在 Provider 边界拒绝越权/缺失/重复名称，并只发布经过校验的定义。

## Migration Plan

1. 先在 Core 定义 declaration/provider/binding/store 类型，并为不含 `tools` 的既有 Skill 保持空声明兼容。
2. 更新 Registry、Skill invocation、Persistence composition 和内置 adapters；旧数据没有 binding 时按空 Session Tool 状态启动。
3. 接入 Application Session Tool resolver，让现有 Coding Loop 逐请求读取 merged catalog；全局 Tool 行为保持不变。
4. 增加 local/MCP/HTTP Provider 示例和端到端恢复/reconcile 测试。
5. 若回滚，停止注入 Session Tool resolver 即可恢复全局 Tool 路径；已写入的 binding 文件/表只包含元数据，可由后续版本忽略或清理。
