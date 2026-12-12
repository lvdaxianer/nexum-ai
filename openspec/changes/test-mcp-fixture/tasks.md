# Tasks

## 1. Fixture foundation and parameterized catalog

- [x] 1.1 建立 `test-mcp` 场景控制器、确定性数据集、调用记录 API 和参数化 Tools/Resources/Prompts；验证 fixture 单元测试覆盖 reset、参数归一化、调用记录、无敏感字段、搜索筛选分页、创建后查询、指标计算和稳定错误返回。

## 2. Transport adapters and lifecycle

- [ ] 2.1 实现进程内 Connector 并接入现有 Runtime 注入边界；验证 Application MCP Registry、Tool Bridge、超时、取消和错误场景使用共享 fixture 通过。
- [ ] 2.2 实现真实 stdio MCP Server 入口和可控子进程生命周期；验证官方 MCP Client 能完成 initialize、catalog discovery、parameterized call、unexpected close 和 cleanup。
- [ ] 2.3 实现 loopback HTTP MCP fixture 并复用同一场景引擎；验证 HTTP 注册、断开、重试、授权-required 和关闭清理测试通过。

## 3. Test Workbench integration

- [ ] 3.1 在 Test Workbench Runtime 默认注入 `test-mcp`，支持 `NEXUM_TEST_MCP_SCENARIO` 场景选择和安全回退；验证默认启动能列出并调用 MCP Tool，场景覆盖正常、slow、flaky、error 和 needs-auth。
- [ ] 3.2 更新 `packages/nexum-test/README.md`，说明参数化 Tool、Resources、Prompts、场景变量和清理规则；验证文档中的启动命令与实际脚本一致。

## 4. Integration verification

- [ ] 4.1 运行 `packages/nexum-test`、`packages/nexum-application`、`packages/nexum-integrations` 和 `packages/nexum-server` 的 focused tests 与 typecheck，确认新 fixture 不改变既有 MCP 契约。
- [ ] 4.2 运行根目录 `bun run check`、`git diff --check` 和 OpenSpec strict validation，确认无生成文件、敏感字段或未覆盖的任务。

## Workflow follow-up

- 通过每个任务的 review、per-task audit 和验证后，逐项勾选对应任务。
- 所有任务完成后执行最终审计并归档 `test-mcp-fixture` OpenSpec change。
