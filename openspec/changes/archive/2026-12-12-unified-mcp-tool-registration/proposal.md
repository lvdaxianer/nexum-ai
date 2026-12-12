# Proposal

## Why

当前 Runtime 已经支持远程 HTTP MCP、本地 stdio MCP、本地 Function Tool 和
MCP Tool 到 Function Calling 的转换，但注册入口、状态展示和 Session 可见性
仍然容易被理解为几套彼此独立的能力。用户通过 CLI、Client 或 Web 注册 MCP
后，需要在同一个 Runtime 中看到一致的连接状态，并明确区分全局 MCP、Session
MCP、MCP Tool 和普通 Function Tool。

现在补齐这条抽象边界，可以让 Runtime 成为连接和状态的唯一来源，同时保留
HTTP、stdio、文件、内存、远端 Runtime 等适配器的可替换性。

## What Changes

- 新增统一的 MCP Runtime 注册能力，覆盖远程 HTTP 和本地 stdio transport。
- 支持 `global` 和 `session` 两种 MCP 注册范围；全局注册可持久化，Session
  注册默认随 Session 生命周期清理。
- 让 CLI、Client 和 Web 使用同一份 Runtime MCP 注册与状态快照。
- 将 MCP Tool、内置 Tool、本地 Function Tool 和 Plugin Tool 统一接入
  Application Tool Registry，但保留各自来源和生命周期语义。
- 明确 MCP 是 Tool 的连接/发现/调用协议，Function Calling 是模型侧调用表达，
  不把普通本地函数误标为 MCP。
- 统一展示 MCP 总数、已连接数、等待连接数、授权状态和失败状态，并区分
  HTTP 与 stdio。
- 继续禁止在公开快照、日志和普通目录中暴露 Authorization、Cookie、token、
  secret 或 API key。
- 不直接读取 Codex 或 Claude 的私有配置文件；外部配置导入保留为未来适配器。

## Capabilities

### New Capabilities

- `mcp-runtime-registration`: Runtime 对远程/本地 MCP 的注册、范围、持久化、
  生命周期、状态快照和适配器组合。

### Modified Capabilities

- `session-tool-runtime`: Session Tool Catalog 按 Session MCP 范围过滤，并将
  Global MCP Tool、Session MCP Tool、本地 Function Tool 和其他 Tool Provider
  按统一 Function Calling 定义合并，同时保持来源隔离。

## Impact

- Core：MCP 注册范围、状态快照和 Tool 来源语义。
- Protocol：MCP 注册输入、范围和安全状态契约。
- Application：Runtime 适配器组合、Session 过滤和统一 Tool Registry。
- Integrations：HTTP、stdio、OAuth、持久化和远程 Runtime 适配器。
- Server / Client：注册 API、状态读取和跨进程适配。
- CLI / Web：MCP 数量、transport、范围和连接状态展示。
- Tests / docs：补充远程、本地、Global、Session、Tool Calling 和安全边界验证。
