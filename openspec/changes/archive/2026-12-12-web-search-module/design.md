# Design

## Context

当前公开包只有一个 `nexum-ai`，通过 `nexum-ai/<subpath>` 暴露内部 workspace 模块；`@nexum/core` 定义 Runtime、Session、Tool 和 Permission 端口，`@nexum/integrations` 实现外部环境适配，`@nexum/application` 负责组合 Runtime 和按 Session 解析 Tool Catalog。现有 Session Tool Runtime 已能在每次模型请求前解析 Session 隔离的 Tool 目录，但尚无 Web 能力。

本设计遵循 `proposal.md` 与 `specs/web-access/spec.md`：Web 是可选能力，凭据由宿主显式绑定，Provider 对 Core 和模型保持不可见。

## Goals / Non-Goals

**Goals:**

- 新增内部 `@nexum/web` workspace 模块并发布为 `nexum-ai/web`。
- 让 `web_search`、`web_fetch` 通过稳定的 Web Port 和 Provider 契约接入现有 Tool Catalog。
- 支持 Runtime 默认绑定和 Session 覆盖绑定，且默认不注入 Web Tools。
- 支持 `value`、`env` 和 `credential` 凭据引用，所有原始凭据只存在于运行时内存或宿主 Credential Resolver。
- 将 DeepSeek、Tavily、Exa、SearXNG 实现放在 Integrations，使用注入的 Fetch 和 Credential Resolver，便于测试。
- 对 HTTP Fetch 施加 URL、DNS/目标、重定向、超时、响应大小、文本长度和取消边界。
- 更新发布构建、公共 subpath 验证、模块文档和根 README。

**Non-Goals:**

- 不在本 change 中实现浏览器自动化、登录、点击或深度研究 Agent。
- 不把 Web 凭据写入 Session 持久化，也不实现用户级凭据管理 UI。
- 不自动扫描环境变量，不在多个 Provider 之间静默 fallback。
- 不改变现有 ModelPort 的供应商协议，不把 DeepSeek 原生搜索工具硬编码进通用模型适配器。

## Decisions

### 1. Use a public subpath backed by an internal workspace module

新增 `packages/nexum-web`，内部包名为 `@nexum/web`，发布脚本将其映射到 `nexum-ai/web`。用户不需要安装或直接依赖任何 `@nexum/*` 包；发布构建、类型声明、模块索引和文档验证沿用现有 `publicEntries` 映射。

候选方案是把所有 Web 类型和实现塞进 `@nexum/core`，但这会扩大 Core 的职责并让未来 Web Provider 变更影响基础运行时；或者新建独立可发布 npm 包，但会违反 Nexum 的 single public package 约束。

### 2. Keep the Web seam in `@nexum/web` and external adapters in Integrations

`@nexum/web` 依赖 Core，定义 `NexumWebPort`、Provider、Binding、Credential Source、Result 和 Error，并提供 Provider Registry、Binding Registry 与模型工具定义。`@nexum/integrations` 依赖 Web 契约并实现 DeepSeek、Tavily、Exa、SearXNG 和通用 HTTP Fetch。Application 只负责把 Web Runtime 的 Tool bindings 合并到已有 Session Tool Catalog。

这样 Core 不导入 Web 实现；Web 模块仍可被自定义宿主单独组合；Provider 替换不改变模型工具 schema。

### 3. Bind credentials explicitly and keep them process-local

Binding 使用判别联合：`{ source: "value", value }`、`{ source: "env", name }` 或 `{ source: "credential", id }`。`env` 仅在宿主显式引用时解析，不能因为环境存在 Key 就启用 Web。Credential Resolver 在绑定或请求边界解析凭据；SessionRecord 只保存普通 Session 元数据，不保存 Binding 原文、Key 或执行对象。

Runtime 级 Binding 作为默认值，Session 级 Binding 覆盖默认值；Session 删除时释放内存绑定。子 Session 不自动复制父 Session 的原始凭据，只有 Runtime 级默认值可以继续生效。

### 4. Resolve Web tools through the existing per-Session catalog

Application 在现有 `NexumToolCatalogResolver` 解析阶段根据 Session Binding 增加 `web_search` 和 `web_fetch` 定义；没有 Binding 时不增加。全局 ToolPort 在执行时再次按 Session ID 读取 Binding，避免目录和执行状态不一致。显式 Workflow Catalog 继续拥有最终过滤权。

Web Tool 的权限动作使用独立的 `web.search` 与 `web.fetch`，资源分别是查询词和规范化 URL；两者不经由 Shell 或 MCP 伪装执行。

### 5. Separate search Provider from fetch Provider

搜索 Provider 只实现统一的 `search`，网页读取先使用带安全边界的 `HttpWebFetchProvider`。DeepSeek、Tavily、Exa 和 SearXNG 不需要同时承担网页抓取职责；未来可增加 Provider-backed fetch 而不修改模型工具契约。

搜索返回标准化来源列表；Fetch 返回受限纯文本和来源 URL。所有外部网页内容在模型上下文中视为不可信数据。

### 6. Use explicit Provider selection without silent fallback

Binding 直接指定 Provider ID；不存在、凭据缺失或不可用时返回结构化错误，不自动切换其他 Provider。Provider 的 HTTP 请求通过注入 `NexumFetch`，测试使用假的 Response，不依赖真实网络或密钥。

### 7. Treat HTTP Fetch as a security boundary

Fetch 在发出请求前只接受 HTTP(S)，拒绝 userinfo、危险端口、本机/私网/链路本地/元数据目标，并对 DNS 解析结果和每次重定向重新检查。响应使用 timeout、最大字节数、最大字符数和 content-type 约束；HTML 只提取有限可见文本，脚本和隐藏内容不进入结果。所有请求沿用 Tool Request 的 AbortSignal。

## Risks / Trade-offs

- [Provider API 变化] → 每个适配器隔离请求/响应解析，并用注入 Fetch 覆盖成功、限流、认证、空结果和 malformed response 测试。
- [网页 Prompt Injection] → 结果和 Fetch 内容明确标记为外部不可信；系统提示词、权限策略和工具注册永远不由网页内容修改。
- [SSRF/重定向绕过] → 目标解析和重定向都经过统一安全检查，拒绝本地和私网解析结果，并限制响应大小与超时。
- [Session 绑定与 Tool Catalog 不一致] → 目录解析和执行入口共享同一个内存 Binding Registry，并在执行时二次校验 Session ID。
- [Key 泄露] → Binding 不进入 SessionRecord、事件、Tool Result 或日志；错误摘要使用 Core 的敏感值脱敏工具。
- [新公共 subpath 漏记] → 更新 public entry 映射、文档索引、构建、验证和 consumer smoke test，并运行 `bun run verify:nexum` 与 `bun run verify:docs`。

## Migration Plan

1. 发布新增 `nexum-ai/web`，旧入口和既有 Runtime 行为保持不变；未传 Web Binding 的 Runtime 行为完全不变。
2. 在 Application 增加可选 Web 组装参数和 Session Binding API；不迁移已有持久化 Session 的任何字段。
3. 先通过 fake Fetch 验证 Provider 和安全边界，再运行各包测试、全仓库 check、发布构建和仓库外 subpath consumer 验证。
4. 若需要回滚，移除 Application 的 Web 组装参数和 public entry；已有 Runtime 无 Web Binding，因此无需数据迁移。
