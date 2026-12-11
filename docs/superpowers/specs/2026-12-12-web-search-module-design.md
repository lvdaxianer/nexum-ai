# Web Search 模块设计

## 目标

为 Nexum 增加可选、可替换、按 Runtime 或 Session 显式绑定的 Web 能力，并以 `nexum-ai/web` 公共 subpath 发布。未绑定 Web 能力时，模型工具目录保持现状，不出现 `web_search` 或 `web_fetch`。

## 模块边界

```text
nexum-ai/core
  └─ 基础 Runtime、Session、Tool、Permission 抽象

nexum-ai/web
  └─ Web Port、Provider、Binding、凭据来源、工具契约和绑定编排

nexum-ai/integrations
  └─ DeepSeek、Tavily、Exa、SearXNG、HTTP Fetch 具体适配器

nexum-ai/application
  └─ 将 Web 能力组合到 Runtime 和 Session Tool Catalog
```

源码 workspace 使用 `@nexum/web`，发布包仍然只有一个 `nexum-ai`，用户通过 `nexum-ai/web` 导入。

## 绑定与凭据

Web Binding 支持三种凭据来源：直接值、显式环境变量名称和服务端 Credential Reference。环境变量不会被自动扫描；没有显式 Binding 时 Web Provider 不初始化，模型目录也不注入 Web Tools。

Runtime Binding 是默认值，Session Binding 可以覆盖它。原始 Key 只存在于进程内 Binding Registry 或服务端 Credential Resolver 中，不进入 SessionRecord、消息、Prompt、Tool Result、事件、日志或普通 API 响应。

## 工具与 Provider

模型只看到两个稳定工具：`web_search` 和 `web_fetch`。搜索 Provider 只返回统一来源列表；网页读取使用独立的安全 HTTP Fetch Provider。DeepSeek、Tavily、Exa 和 SearXNG 的具体协议只存在于 Integrations，Provider 切换不改变模型工具 schema。

工具目录按 Session 解析，执行时再次按 Session ID 校验 Binding。未绑定、Provider 不可用、凭据缺失、超时、取消和上游错误都转换为稳定 Tool Result，不静默切换 Provider。

## 安全边界

HTTP Fetch 只允许 HTTP(S)，在初始目标和每次重定向处检查本机、私网、链路本地和云元数据地址；请求和返回均有超时、响应大小、文本长度、content-type 和 AbortSignal 限制。网页内容标记为外部不可信，不能改变系统提示词、权限策略或工具注册。

## 验收与验证

- 无 Web Binding 的 Runtime 不向模型暴露 Web Tools。
- Runtime/Session Binding 只影响绑定范围内的 Session。
- 四种搜索 Provider 使用相同的搜索输入和来源输出契约。
- Fetch 拒绝 SSRF 目标并正确处理截断、超时和取消。
- `nexum-ai/web` 的 JS、类型声明、文档和发布 tarball 验证通过。
- 受影响包测试、`bun run check`、发布验证和仓库外 subpath consumer smoke test 均通过。
