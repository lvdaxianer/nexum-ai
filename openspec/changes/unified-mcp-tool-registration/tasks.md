# Tasks

## 1. Core MCP Scope 与安全身份

- [x] 1.1 在 `packages/nexum-core/src/mcp.ts` 增加 `McpServerScope`，让 `McpServerConfig` 和 `McpServer` 支持 `global`/`session`，缺省配置规范化为 Global；在 `packages/nexum-core/test/mcp.test.ts` 覆盖默认 Scope、HTTP/stdio Scope 和 `scope + serverID` 冲突边界，运行 `bun test packages/nexum-core/test/mcp.test.ts` 验证。
- [x] 1.2 扩展 Core MCP 查询与执行端口，使带 `sessionID` 的查询只返回 Global 与所属 Session 的 Server，越权 `callTool` 在 Connector 前失败；新增跨 Session 隔离测试并运行 `bun test packages/nexum-core/test/mcp.test.ts` 验证。
- [x] 1.3 为 Core MCP 状态快照增加 transport、scope、重试和安全错误摘要的稳定语义，运行 Core typecheck 和敏感字段测试，确认快照不包含 headers、env token 或 OAuth 凭据。

## 2. Application Runtime 持久化与生命周期

- [x] 2.1 为 Global MCP 保留现有 ConfigStore 恢复路径，为 Session MCP 增加临时 Registry 入口；补充 `packages/nexum-application/test/mcp-tools.test.ts` 的 Global/Session 恢复与可见性测试，并运行 `bun test packages/nexum-application/test/mcp-tools.test.ts`。
- [x] 2.2 在 Session 关闭路径释放 Session MCP：取消重试、关闭 HTTP/stdio transport、清理 Registry entry 和 Tool binding；新增“关闭 Session 后不可执行且不恢复”的测试并运行 Application 包测试。
- [x] 2.3 保持 HTTP 与 stdio 由同一个 Runtime Registry 组合，覆盖远程连接、本地子进程、OAuth CredentialStore 和 Scope-aware credential key；运行 `bun typecheck` 与 Application MCP 测试验证。

## 3. Protocol、Server 与 Client 注册适配器

- [x] 3.1 在 `packages/nexum-protocol/src/index.ts` 增加 MCP Scope、transport 和安全摘要类型，保持缺省 Scope/transport 的旧 Client 兼容；更新 `packages/nexum-protocol/test/protocol.test.ts` 验证 HTTP、stdio、Global、Session 和敏感字段契约。
- [x] 3.2 在 `packages/nexum-server/src/index.ts` 将 POST/GET/DELETE MCP API 映射到 Scope-aware Runtime，并仅对 Global 配置持久化；在 `packages/nexum-server/test/mcp-api.test.ts` 覆盖远程/本地、Global/Session、重复注册、冲突、删除和重启行为。
- [x] 3.3 在 `packages/nexum-client/src/index.ts` 暴露 Scope-aware MCP 注册与列表调用，更新 `packages/nexum-client/test/mcp.test.ts` 验证 CLI/Web 共用的请求路径、payload 和安全响应；本仓库不存在 `packages/client` 或 `generate` 脚本，权威客户端为手写的 `packages/nexum-client`，已通过其类型检查和契约测试核验。
- [x] 3.4 运行 Server/Client/Protocol 包级 typecheck 和测试，确认旧的无 Scope `mcp.add({ id, name, url })` 调用仍被解释为 Global HTTP 注册。

## 4. Application Tool Catalog 与 Function Calling 桥接

- [x] 4.1 更新 `packages/nexum-application/src/local-tools.ts` 让 MCP Tool Catalog 以当前 `sessionID` 查询可见 Server，分别合并 Global MCP Tool、Session MCP Tool、本地 Function Tool、内置 Tool 和 Plugin Tool；在 `packages/nexum-application/test/mcp-tools.test.ts` 验证目录合并和来源隔离。
- [x] 4.2 为 Tool binding 保留 MCP、local Function、builtin、plugin 来源元数据，但不把来源字段泄漏到模型 Function Calling schema；测试 MCP Tool 使用 `tools/list`/`tools/call`，本地函数直接执行，且本地函数不增加 MCP Server 计数。
- [x] 4.3 增加越权 Tool 调用测试：Session B 伪造 Session A 的 MCP Tool 名称时必须在 Connector 前失败；运行 `bun test packages/nexum-application/test/mcp-tools.test.ts` 和 `bun typecheck` 验证。

## 5. CLI 与 Web Runtime 状态展示

- [x] 5.1 更新 `packages/nexum-cli/src/admin.ts` 的 `mcp list`、`status` 和注册命令，显示 MCP Server 总数、已连接数、Scope、HTTP/stdio transport 和错误摘要；在 `packages/nexum-cli/test/admin.test.ts` 验证 Global/Session 两类输出且不显示凭据。
- [x] 5.2 更新 `packages/nexum-test/src/mcp-state.ts`、`main.tsx` 和 `styles.css`，显示 `total/connected`、pending/retrying/needs_auth/failed 统计、Scope、transport 和当前 Session 摘要；在 `packages/nexum-test/test/mcp-state.test.ts` 覆盖统计和稳定列表更新。
- [x] 5.3 保持 Web 页面可见时对 pending/retrying 轮询、隐藏时停止、恢复时刷新，并保证 MCP Server 数量与 MCP Tool 数量分开展示；运行 `bun test packages/nexum-test/test/mcp-state.test.ts` 和 `bun run --cwd packages/nexum-test typecheck`。

> T5 回归备注：CLI/Web 定向测试、包级 typecheck、Web 构建和 lint 已通过；完整 `packages/nexum-test` 测试仍受本机缺少 Playwright Chromium 以及既有 package-release 构建测试超时影响。

## 6. 文档、端到端验证与交付

- [ ] 6.1 更新 `docs/zh-CN/capabilities/mcp.md`、`docs/capabilities/mcp.md` 和 `packages/nexum-test/README.md`，说明 MCP 与 Function Calling 的区别、远程/本地 transport、Global/Session Scope、CLI/Client/Runtime 统一入口和凭据边界；运行 `bun run verify:docs`。
- [ ] 6.2 在测试 Runtime 中同时注册 HTTP Global、stdio Global 和 Session MCP，验证 CLI/Client/Web 读取同一快照、Session 隔离、Tool Catalog 和 Session 关闭清理；运行相关包测试和一条真实 HTTP API 集成测试。
- [ ] 6.3 运行 `bun run check`、`bun run typecheck:tsc`、所有受影响包测试和 OpenSpec 严格校验，完成代码审查、计划一致性审计、敏感信息检查后再标记任务完成并提交。

## Workflow follow-up

- 完成每个任务的 RED/GREEN、包级验证、代码审查和 per-task audit 后，按 `SOURCE_BRANCH=develop` 逐任务提交并合并回 `develop`。
- 所有任务完成后运行最终审计，归档 `unified-mcp-tool-registration`，再次验证 `develop` 包含全部任务。
