# Nexum Application

Application 是 Nexum 的 Runtime Composer。源码 workspace 名称是 `@nexum/application`，发布后通过 `nexum-ai/application` 使用；用户只需要安装一个 `nexum-ai` 包。

```bash
npm install nexum-ai
```

```ts
import { createEmbeddedRuntime } from "nexum-ai/application"
import type { ModelPort } from "nexum-ai/core"

declare const model: ModelPort
const runtime = createEmbeddedRuntime({ model, defaultAgentMode: "plan" })
const session = await runtime.sessionService.create({
  directory: process.cwd(),
  name: "demo",
  mode: "build",
})
await runtime.codingLoop.run({ sessionID: session.sessionID, text: "检查当前项目" })
```

它把 Core、Persistence 和 Integrations 组合成可运行 Runtime。快速嵌入使用 `createEmbeddedRuntime`，本地文件运行使用 `createLocalRuntime`，SQLite/服务端恢复使用 `createSqliteRuntime`；也可以通过 `NexumRuntimeOptions` 注入自己的 Model、Host、Permission、Store、`defaultAgentMode` 或初始 `locale`。Runtime 的 `localeStore` 支持动态切换，但切换只作用于之后创建的 Session；已有 Session 使用创建时保存的 Prompt Profile。Runtime 默认模式同样只作用于未显式指定 mode 的新 Session，Session 创建参数优先级更高。

Skill 可以在 `SKILL.md` frontmatter 中声明 `tools`，宿主通过 `skillToolProviders` 注册对应的本地、MCP 或 HTTP Provider。Provider 只在当前 Session 的模型请求需要解析 Tool catalog 时懒加载；Persistence 只保存 binding 元数据，不保存执行函数、连接对象或凭据。完整示例见 [`Skill Session Tool`](../../docs/zh-CN/examples/session-tool-runtime.md)。

Application 不负责 UI 和 HTTP 传输。需要服务端时再组合 `nexum-ai/server`，需要客户端时组合 `nexum-ai/client`；持久化实现见 `nexum-ai/persistence/memory`、`nexum-ai/persistence/file` 和 `nexum-ai/persistence/sqlite`。

运行约束：`model`、工作目录和敏感能力由宿主提供；生产服务应使用可恢复的文件或 SQLite Persistence，不要把内存状态当作重启恢复方案。

仓库内开发：`bun test --cwd packages/nexum-application`、`bun run --cwd packages/nexum-application typecheck`。
