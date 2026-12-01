# Nexum Test Workbench（内部）

`@nexum/test` 是跨层验证和可启动 Test Workbench，不是生产运行时，也不是发布包公共入口。完整演示平台的左侧导航、Session、模型、Skill、权限和 MCP 管理都在这里；右侧聊天区域通过 `import { ChatSurface } from "@nexum/chat-surface"` 引入。

它对应内部 Test Workbench（含 ChatSurface），不是 `nexum-ai` 的公共 UI 入口。外部项目只应安装 `nexum-ai` 并导入 `nexum-ai/chat-surface`。

它重点验证 Session、Coding Loop、工具、Permission、Question、Skill、Context、HTTP/SSE、事件、SQLite 重启恢复和三语言 UI。语言选择是全局的新 Session 默认值；切换语言后，当前 Session 的提示词语言标识和输入内容保持不变。

仓库内运行：`bun run dev`；自动化验证：在该包目录执行 `bun test` 和 `bun run typecheck:tsc`。用户不应从 `@nexum/test` 导入运行时能力。
