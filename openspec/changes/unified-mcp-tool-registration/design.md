# Design

## Context

现有 MCP 生命周期已经由 `@nexum/core` 的 `McpRegistry`、`McpConnector`、
`McpServerConfigStore` 和 `McpCredentialStore` 组成；Application Runtime 默认
使用官方 SDK 连接远程 HTTP 或本地 stdio MCP。Server 通过实验性 HTTP API 暴露
注册和状态，Client、CLI 与 Web Workbench 读取同一份状态快照。

现有 `McpServerConfig` 没有 Scope，`McpServer` 快照也没有 Scope；`listServers()`
和 Tool Registry 默认按 Runtime 全量读取。因此只在界面上增加 Session 标签无法
形成隔离，必须同时修改注册身份、查询过滤、工具目录和执行入口。

现有本地 Function Registry 已经将进程内函数转换为 `ModelToolDefinition`，而
Application Tool Registry 已经将 MCP `tools/list` 转换为同样的模型工具定义。两者
应共享模型调用形状，但不能共享 MCP Server 连接状态。

## Goals / Non-Goals

**Goals:**

- 让远程 HTTP MCP 和本地 stdio MCP 使用同一套注册和状态语义。
- 支持 Global 和 Session 两种 Scope，并在查询、Tool Catalog、执行和清理环节保持一致。
- 让 CLI、Client 和 Web 通过同一个 Runtime 看到统一状态。
- 让 MCP Tool、local Function、builtin Tool 和 Plugin Tool 统一进入模型 Function Calling 目录，同时保留来源信息。
- 让统计区分 MCP Server 数量和模型可见 Tool 数量。
- 保持凭据只在 Credential Store 中流转，不扩大公开快照和日志的敏感信息面。

**Non-Goals:**

- 不直接读取或同步 Codex、Claude 等外部客户端配置文件。
- 不把任意 JavaScript 函数序列化后通过 Client HTTP API 注册到 Runtime。
- 不为每个 Session 创建独立的 Application Tool Registry；Session 隔离通过 MCP 可见性和现有 Session Tool Catalog 完成。
- 不把 Protocol 层变成 MCP 状态或凭据存储层。
- 不修改 MCP SDK 的底层 HTTP 或 stdio 传输实现。

## Decisions

### 1. 用显式 Scope 扩展 MCP 注册身份

在 Core 中定义可序列化的 Scope：

```ts
type McpServerScope =
  | { readonly kind: "global" }
  | { readonly kind: "session"; readonly sessionID: string }
```

`scope` 缺省时规范化为 `{ kind: "global" }`，保证现有配置兼容。注册身份由
`scope + serverID` 组成，而不是单独使用 `serverID`，因此同一个 ID 可以同时存在
于 Global 和某个 Session；同一 Scope 内的等价配置保持幂等，冲突配置仍拒绝覆盖。

选择显式 Scope 而不是额外的 `sessionID?: string`，是为了避免空字符串、全局和
Session 注册之间的隐式歧义，并让 Protocol、持久化和 UI 使用同一结构。

### 2. Global 持久化，Session 默认临时

Global 配置继续写入现有 `McpServerConfigStore`，Runtime 重启后恢复。Session 配置
只进入当前进程的 Registry，并由 Application 在 Session 关闭时调用释放操作；不把
连接对象、执行器或凭据写入 Session 元数据。

这样可以避免 Session MCP 在 Runtime 重启后意外泄漏给新 Session。若未来需要恢复
Session MCP，可在独立的 Session registration store 中增加明确的 durable policy，
不改变当前默认语义。

### 3. 在 Core 查询和执行边界实施 Session 过滤

扩展 MCP 查询端口，使读取 Server 列表时可以携带当前 Session 身份：

```ts
listServers(input?: { readonly sessionID?: string }): Promise<readonly McpServer[]>
```

无 `sessionID` 的管理查询返回所有安全快照；带 `sessionID` 的 Tool Catalog 查询
只返回 Global Server 和该 Session 的 Server。`McpRegistry.callTool` 继续接收
`sessionID`，在执行前验证目标 Server 的 Scope；越权调用在进入 Connector 前失败。

选择 Core 过滤而不是仅在 UI 过滤，是因为 UI 过滤不能阻止模型伪造 Tool 名称直接
调用。选择可选查询参数而不是替换 `McpPort` 为另一套 Session 专用接口，是为了
兼容已有远程 Adapter 和现有 MCP 测试端口。

### 4. transport 只选择 Connector，不改变注册模型

`McpServerConfig` 继续使用统一联合类型：HTTP 配置带 `url`，stdio 配置带
`command/args`。Application Runtime 根据 `transport` 注入 HTTP 或 stdio Connector；
Registry、Scope、重试、授权、状态和 Tool Catalog 不分叉。

这保留了以下结构：

```text
HTTP config  ─┐
              ├─ McpRegistry ── Application Tool Registry
stdio config ─┘
```

而不是创建两套 MCP Registry 或让 Client 直接启动本地进程。

### 5. 以统一模型 Tool 定义桥接 Function Calling

Application Tool Registry 继续输出 `ModelToolDefinition`，但内部绑定增加来源：

```ts
type NexumToolSource =
  | { readonly kind: "builtin" }
  | { readonly kind: "local_function"; readonly providerID: string }
  | { readonly kind: "mcp"; readonly serverID: string; readonly transport: "http" | "stdio" }
  | { readonly kind: "plugin"; readonly pluginID: string }
```

MCP Tool 通过 `tools/list` 获得定义，执行时通过 `tools/call`；Local Function 通过
进程内函数绑定执行。两者对模型的参数形状一致，但状态、权限资源和清理逻辑由
来源适配器处理。

### 6. 统计从安全快照派生，不保存第二份计数

Server 不新增独立的计数存储。Client、CLI 和 Web 从同一份 MCP 快照计算：

```text
MCP Server: total / connected / pending / retrying / needs_auth / failed / disabled
MCP Tool:   connected server 暴露的 Tool 数量
```

这样可以避免连接状态和计数状态发生竞态。一个 MCP Server 暴露多个 Tool 时，
Server 数量和 Tool 数量保持语义独立。

### 7. Protocol 只承载安全契约，适配器决定落点

Protocol 增加 Scope 和 transport 的输入/输出类型，保持既有实验性路径；Server
将 HTTP 请求映射到 Application MCP 注册服务，Client 提供 HTTP 适配器，CLI 和
Web 只调用 Client。文件、内存、SQLite、远端 Runtime 的差异留在 Application 或
Integrations 组合层。

不新增一套“Protocol Registry”，因为 Protocol 不持有连接和生命周期；这会造成
状态双写并破坏 Runtime 作为唯一事实来源的约束。

### 8. 连接关闭与凭据隔离

Session 释放必须先取消重试定时器、关闭 transport、清理 Registry entry，再清理
Session Tool binding。OAuth Credential Store 的 key 使用 Scope-aware registration
identity，避免 Session 注册复用或覆盖 Global 凭据。公开状态只返回错误 code、脱敏
message、retryAttempt 和 nextRetryAt。

## Risks / Trade-offs

- **[Risk] 现有 `McpPort` 实现较多，增加 Session 查询参数会扩大测试修改面。** → 保留参数可选，先让真实 Registry 实施过滤，再逐一更新 Adapter 和测试替身。
- **[Risk] Session MCP 的连接和 Session 删除存在竞态。** → 释放操作复用 Registry 的 generation、AbortController 和安全 close 机制，并在关闭后拒绝新的 Session-scoped 注册。
- **[Risk] 同一 server ID 在 Global 和 Session Scope 下产生 UI 混淆。** → 快照展示 Scope，内部 key 使用 scope-aware identity，UI 使用 `scope + id` 作为行身份。
- **[Risk] MCP Server 数量与 Tool 数量被用户混为一谈。** → UI、CLI 和文档分别展示 Server summary 与 Tool catalog count。
- **[Risk] stdio `env` 或 HTTP headers 泄漏敏感值。** → 继续沿用现有边界校验；测试覆盖公开响应、错误、事件和日志文本不含敏感值。
- **[Risk] 公共 Protocol 输入增加字段后旧 Client 仍发送旧 payload。** → `scope` 缺省解释为 Global，`transport` 缺省解释为 HTTP，保留旧调用兼容性。

## Migration Plan

1. 先扩展 Core 类型、Registry 查询/执行边界和 Application 组合，不改变默认 Global 行为。
2. 再扩展 Protocol、Server、Client 的可选 Scope 输入，并为 HTTP/stdio 增加契约测试。
3. 更新 Application Tool Registry，使 Session Tool Catalog 使用带 Session 身份的 MCP 查询。
4. 更新 CLI 和 Web 展示，统计从快照派生并显示 Scope/transport。
5. 补充文档、全量检查和远程/本地/Global/Session 端到端验证。

回滚时删除新 Client/Server Scope 字段的使用即可；由于缺省 Scope 仍是 Global，旧
配置和旧 Client 请求不会因缺少字段而失效。Session Scope 的运行时数据不进入旧的
Global 配置存储，因此不会产生需要迁移的持久化记录。
