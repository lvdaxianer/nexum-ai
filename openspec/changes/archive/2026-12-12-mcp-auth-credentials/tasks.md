# Tasks

## 1. Core 连接生命周期

- [x] 1.1 在 `packages/nexum-core/test/mcp.test.ts` 先增加禁用期间不连接、取消重试定时器、连接晚到不复活和禁用状态恢复不连接的失败测试，并运行 `bun test test/mcp.test.ts` 确认测试因缺少行为而失败。
- [x] 1.2 在 `packages/nexum-core/src/mcp.ts` 统一所有自动连接、手动连接、retry timer 和连接完成回调的 disabled 优先级，确保禁用后不再调用 Connector；运行同一测试文件确认新增测试通过。
- [x] 1.3 在 Core 中明确 transient connection、credential/auth 和 invalid configuration 的重试分类，补充失败分类测试并确认 `bun test test/mcp.test.ts` 全部通过。

## 2. 凭证契约与持久化

- [x] 2.1 在 `packages/nexum-core/src/mcp.ts` 增加凭证引用、凭证类型和安全凭证状态端口，保持现有 OAuth 类型向后兼容；运行 Core 类型检查确认公共类型可被 Application 引用。
- [x] 2.2 在 `packages/nexum-persistence/src/mcp-store.ts`、`packages/nexum-persistence-sqlite/src/store.ts` 和 `packages/nexum-persistence-postgres/src/record-stores.ts` 实现按 Server identity + Scope 隔离的凭证存储/状态读取，并补充配置与凭证分离及敏感字段拒绝测试；运行对应 persistence 测试确认凭证不出现在配置读取结果中。
- [x] 2.3 在 `packages/nexum-application/src/index.ts` 组合 Credential Store 与 MCP Runtime，并为现有 OAuth 恢复流程增加安全状态查询；运行 `packages/nexum-application` 的 MCP Runtime 测试确认 OAuth 行为不回归。

## 3. 认证适配与 Connector

- [x] 3.1 在 `packages/nexum-integrations/src` 增加通用 MCP Auth Adapter 边界，让 OAuth、API Key/Bearer 和后续认证方式只在建立连接时注入凭证；补充不含真实密钥的 Connector 单元测试。
- [x] 3.2 更新 `packages/nexum-integrations/src/sdk-mcp.ts` 的错误分类，使缺少凭证、授权失败和临时网络失败分别映射到安全状态；运行 integrations MCP 测试确认认证错误不触发自动重试。
- [x] 3.3 保持 `packages/nexum-application/src/mcp-provider.ts` 和 Core 配置校验拒绝凭证形状的 URL、Header、stdio 参数与环境变量；运行 persistence、application 和 integrations 相关测试确认原始凭证不会进入配置或错误。

## 4. Protocol、Server、Client 与 Agent

- [x] 4.1 在 `packages/nexum-protocol/src/index.ts` 增加凭证状态、安全配置引用和稳定错误类型，并在 `packages/nexum-server/src/index.ts` 增加只返回状态摘要的查询接口；运行 Server MCP API 测试确认响应不含凭证值。
- [x] 4.2 在 `packages/nexum-client/src/index.ts` 生成对应的凭证状态和授权调用，并按项目规则运行 `bun run generate`（仅当公共 Server HttpApi 发生变化时）；运行 Client MCP 测试确认请求路径和方法正确。
- [x] 4.3 扩展 `packages/nexum-application/src/local-tools.ts` 的 `mcp_registry`，增加 `credential_status`、`authorize` 和安全错误结果，明确禁用 Server 的 retry 必须先 enable；运行 Application MCP Tool 测试确认 Agent 只能看到摘要。

## 5. Workbench 控制面

- [x] 5.1 在 `packages/nexum-test/src/main.tsx`、`packages/nexum-test/src/mcp-state.ts` 和相关样式中加入 credential_missing、needs_auth、auth_failed、disabled 与 Runtime unavailable 状态，确保失败请求不会继续展示旧的 connected 事实；运行 `bun test test/mcp-state.test.ts` 确认状态聚合和按钮条件。
- [x] 5.2 在右侧 MCP 抽屉保留 OAuth 授权、禁用/启用和失败重试互斥操作；原始 API Key 不提供对话框录入或清除入口，统一由 Credential Store/Auth Adapter 管理，避免秘密进入 Agent 上下文；运行工作台状态测试确认禁用状态不显示 Retry。
- [x] 5.3 为 Runtime 不可用和刷新延迟增加列表快照刷新测试，确认列表引用保持稳定、旧连接状态不作为当前事实，并运行 `bun typecheck` 验证前端类型。

## 6. 集成验证与交付

- [x] 6.1 从受影响包目录运行 Core、Persistence、Integrations、Application、Server、Client 和 Workbench 测试，记录既有环境限制并确保新增测试全部通过。
- [x] 6.2 从仓库根目录运行 `bun run check`、`git diff --check` 和 `openspec validate mcp-auth-credentials --strict`，修复全部新增问题。
- [x] 6.3 通过隔离 SQLite Runtime/API 冒烟验证 Context7 注册、disabled 快照、禁用连接入口和安全凭证状态；Core/Workbench 测试覆盖失败重试与 Runtime 暂不可用恢复。用户当前 `4097/11111` 已有进程占用，因此不强行重启其工作台，完成代码审查、提交并合并回 `develop`。

## Workflow follow-up

- 归档 OpenSpec change `mcp-auth-credentials`，并验证归档后的规格包含本次新增与修改的要求。
