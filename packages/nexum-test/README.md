# Nexum Test Workbench（内部）

`@nexum/test` 是跨层验证和可启动 Test Workbench，不是生产运行时，也不是发布包公共入口。完整演示平台的左侧导航、Session、模型、Skill、权限和 MCP 管理都在这里；右侧聊天区域通过 `import { ChatSurface } from "@nexum/chat-surface"` 引入。

它对应内部 Test Workbench（含 ChatSurface），不是 `nexum-ai` 的公共 UI 入口。外部项目只应安装 `nexum-ai` 并导入 `nexum-ai/chat-surface`。

它重点验证 Session、Coding Loop、工具、Permission、Question、Skill、Context、HTTP/SSE、事件、SQLite 重启恢复和三语言 UI。语言选择是全局的新 Session 默认值；切换语言后，当前 Session 的提示词语言标识和输入内容保持不变。

仓库内运行：`bun run dev`；自动化验证：在该包目录执行 `bun test` 和 `bun run typecheck:tsc`。用户不应从 `@nexum/test` 导入运行时能力。

## Test MCP fixture

Test Workbench 默认注入一个本地 `test-mcp`，通过真实 stdio MCP 进程提供确定性 Tools、Resources 和 Prompts。工具返回会根据参数变化：`search_documents` 支持关键词、分类、分页和全文，`create_test_record` 会影响后续搜索，`calculate_metrics` 接受项目、日期范围和分组方式；资源包含目录、周报和 `test://records/{id}`，Prompt 会展开传入的文档、问题或项目参数。

需要测试异常路径时设置场景变量：

```bash
NEXUM_TEST_MCP_SCENARIO=slow bun run dev
NEXUM_TEST_MCP_SCENARIO=flaky bun run dev
NEXUM_TEST_MCP_SCENARIO=error bun run dev
NEXUM_TEST_MCP_SCENARIO=needs-auth bun run dev
```

支持的场景是 `normal`、`slow`、`flaky`、`error` 和 `needs-auth`；未识别的值安全回退为 `normal`。测试代码可使用 `createTestMcpFixture()` 注入进程内 Connector，或使用 `startTestMcpStdio()`、`startTestMcpHttp()` 验证真实协议。HTTP fixture 只监听本机随机端口，所有真实传输都必须在测试结束时调用返回的 `close()`；stdio 客户端关闭后会回收子进程。
