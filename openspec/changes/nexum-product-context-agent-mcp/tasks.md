# Tasks

## 1. 单产品上下文

- [x] 1.1 在 Core 增加通用 `nexum-ai` 产品上下文，并接入每次模型调用的系统消息装配；用测试验证新建、恢复和继续调用都注入同一上下文，且文本不包含具体 MCP/Provider 名称。
- [x] 1.2 补充产品上下文的安全与历史边界测试，验证数据库、配置、客户端、环境和 Session 不会被描述为产品，且上下文不会写入可见 Session 历史；运行受影响的 Core 定向测试。

## 2. 通用 MCP 身份与 Provider 解析

- [ ] 2.1 为 MCP 领域增加通用 canonical identity 和等价配置判断；先写冲突、别名、Global/Session 隔离的失败测试，再实现并运行 Core MCP 定向测试。
- [ ] 2.2 增加 Provider/Adapter 解析边界和 Context7 具体预设，验证远程 HTTP、本地 stdio、未知 Provider、缺少凭据和安全快照场景；运行 MCP Runtime 注册测试并确认不回显秘密。

## 3. Agent MCP Registry 工具

- [ ] 3.1 在 Application Tool Registry 增加单一 `mcp_registry` 内置 Tool，先写自然语言映射到 register/status/retry/enable/disable/remove 的失败测试，再实现统一输入、稳定错误和 Runtime 状态结果。
- [ ] 3.2 接通 Global/Session 注册、重试、启用、禁用和移除的 Runtime 控制端口，验证重复调用幂等、冲突保留旧配置、Global 禁用要求确认、Session 隔离和凭据不进入 Tool 结果；运行 Application 定向测试。

## 4. 运行时与工作台一致性

- [ ] 4.1 验证 Agent 注册完成后现有 Runtime snapshot、工具目录和 MCP Server 统计保持单一事实来源，且一个 Server 的多个 Function Calling Tool 不会增加 Server 数量；运行 Session Tool Runtime 与 MCP 状态测试。
- [ ] 4.2 保持现有右下角 MCP 指标和抽屉的统一计数、错误恢复和全局禁用提示，补充或更新交互测试以覆盖 Agent 操作后的刷新、pending/failed/disabled/empty 状态；运行受影响的前端检查。

## 5. 集成验证与交付

- [ ] 5.1 执行 OpenSpec 一致性验证、代码审查、敏感信息检查和项目级检查，确认没有新增公开 HTTP 契约；运行 `openspec validate nexum-product-context-agent-mcp --strict`、受影响包测试及 `bun run check`。

## Workflow follow-up

- 在所有实现任务通过逐任务审计并提交后，执行最终 OpenSpec 验证与归档。
- 将每个已验证任务分支合并回 `develop`，确认集成分支干净且包含全部变更。
