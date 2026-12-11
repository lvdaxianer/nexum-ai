# Nexum Test Workbench（内部）

`@nexum/test` 是跨层验证和可启动 Test Workbench，不是生产运行时，也不是发布包公共入口。完整演示平台的左侧导航、Session、模型、Skill、权限和 MCP 管理都在这里；右侧聊天区域通过 `import { ChatSurface } from "@nexum/chat-surface"` 引入。

它对应内部 Test Workbench（含 ChatSurface），不是 `nexum-ai` 的公共 UI 入口。外部项目只应安装 `nexum-ai` 并导入 `nexum-ai/chat-surface`。

它重点验证 Session、Coding Loop、工具、Permission、Question、Skill、Context、HTTP/SSE、事件、SQLite 重启恢复和三语言 UI。语言选择是全局的新 Session 默认值；切换语言后，当前 Session 的提示词语言标识和输入内容保持不变。

仓库内运行：`bun run dev`；自动化验证：在该包目录执行 `bun test` 和 `bun run typecheck:tsc`。用户不应从 `@nexum/test` 导入运行时能力。

## DeepSeek Web Search / Web Fetch 联调

测试工作台默认不注入 Web 能力。需要联网搜索和网页读取时，将 `NEXUM_AI_USE` 设置为 DeepSeek Search API Key 后重新启动：

```bash
NEXUM_AI_USE=sk-... bun run dev
```

该变量只在测试工作台启动时启用 Runtime 级 `web_search` 和 `web_fetch`：

- `web_search` 使用 DeepSeek Search Provider，并通过显式 `env` 来源读取 API Key。
- `web_fetch` 使用本地安全 HTTP Provider，不会把 DeepSeek API Key 发送给网页。

凭据不会写入 Session 持久化数据或 Web metadata。未设置或为空时，两个 Web Tool 都不会注册。
