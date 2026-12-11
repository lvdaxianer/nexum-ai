# Nexum Integrations

Integrations 是环境能力适配层，发布入口为 `nexum-ai/integrations`。它提供 OpenAI-compatible Model、本地 Host、目录校验、项目上下文、Skill 文件来源、MCP 连接器，以及 `nexum-ai/web` 的搜索和 Fetch Provider。

联网 Provider 包括 `DeepSeekSearchProvider`、`TavilySearchProvider`、`ExaSearchProvider`、`SearXNGSearchProvider` 和安全边界保护的 `HttpWebFetchProvider`。它们实现 Web 模块的统一契约，不改变模型看到的 `web_search`/`web_fetch` schema；凭据由 Runtime/Session Web Binding 显式传入。

```bash
npm install nexum-ai
```

```ts
import { createOpenAICompatibleModelPort, createLocalHostAdapter } from "nexum-ai/integrations"

const model = createOpenAICompatibleModelPort({ baseUrl, apiKey, model })
const host = createLocalHostAdapter({ directory: process.cwd() })
```

Application 会把这些适配器注入 Core Runtime。Integrations 不负责 Persistence、Session 编排或 UI；替换模型网关、文件系统边界、MCP Transport 时在这里实现或选择适配器。

运行约束：API key、工作目录、Shell 权限和 MCP 凭据由宿主安全配置；不要把凭据写入模型配置回显或前端包。

仓库内开发：`bun test --cwd packages/nexum-integrations`、`bun run --cwd packages/nexum-integrations typecheck`。
