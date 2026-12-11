# Tasks

## 1. Web 契约与模块骨架

- [x] 1.1 新增 `@nexum/web` 内部 workspace 模块，定义 Web Port、Provider、Binding、Credential Source、规范化结果和稳定错误；通过 Core/Web 单元测试验证类型边界、凭据来源和默认不启用语义。
- [x] 1.2 实现 Runtime/Session Web Binding Registry 和按 Session 解析的 `web_search`/`web_fetch` Tool 定义；通过测试验证 Runtime 默认关闭、Session 隔离、覆盖优先级、显式 Catalog 过滤和凭据不进入持久化数据。

## 2. Web Provider 与安全 Fetch

- [x] 2.1 在 Integrations 实现 DeepSeek、Tavily、Exa、SearXNG 搜索 Provider，并将各家响应转换为统一来源结果；用注入 Fetch 的 Provider 测试覆盖认证、空结果、限流、malformed response 和 Provider 不可用。
- [x] 2.2 实现通用 HTTP Web Fetch Provider，增加 HTTP(S) 目标、DNS/私网、重定向、超时、响应大小、文本长度、content-type 和 AbortSignal 边界；用安全边界测试验证拒绝 SSRF、截断和取消。

## 3. Application Runtime 集成

- [x] 3.1 将 Web 模块注入 Application Runtime 和现有 Session Tool Catalog/ToolPort/Permission 流程；通过 Application 集成测试验证绑定 Session 才能调用、跨 Session 拒绝、`web.search`/`web.fetch` 权限资源和稳定 Tool Result。
- [x] 3.2 提供 Runtime 级默认绑定与 Session 级绑定 API，并清理 Session 删除后的内存绑定；通过 Runtime 生命周期测试验证无 Web 配置行为不变、Session 覆盖和 close 清理。

## 4. 公共 subpath 与文档

- [x] 4.1 将内部 `@nexum/web` 映射为 `nexum-ai/web`，同步构建、打包、类型、发布验证和模块文档索引；通过 `bun run verify:nexum`、`bun run verify:docs` 和发布产物检查验证无 workspace 源码泄漏。
- [x] 4.2 更新根 README、`packages/README.md`、Web 模块 README、中文模块文档和最小示例，说明显式绑定、`value`/`env`/`credential` 来源、默认关闭与四种 Provider；通过文档代码块和文档审计验证入口一致。

## 5. 集成验证

- [x] 5.1 运行受影响包的测试、类型检查、Lint、`bun run check`、发布构建和仓库外 subpath consumer smoke test；记录所有验证结果并修复发现的问题。

## Workflow follow-up

- 通过每个任务的 RED/GREEN、代码审查、领域可靠性和 per-task audit 后，逐项标记任务并提交。
- 将每个 task 分支合并回 `develop`；由于项目分支命名规则使用无斜杠短名，保留 task worktree 并在最终报告中记录 canonical cleanup allowlist 冲突。
- 完成最终审计后归档 `web-search-module` OpenSpec change，并验证 `develop` 包含所有任务提交。
