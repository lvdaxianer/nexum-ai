# Design

## Context

`@nexum/test` 的 `src/dev.ts` 负责创建 SQLite/Postgres Runtime 并启动本地 Server。Web 能力已经由 `@nexum/web` 定义契约，由 `@nexum/integrations` 提供 `DeepSeekSearchProvider`；Runtime 的 Web Registry 支持 Runtime 级 Binding 和 `env` credential source。

## Goals / Non-Goals

**Goals:**

- 在 Test Workbench 启动边界集中决定是否启用 DeepSeek Search。
- 将环境变量名称作为 credential source 传入，而不是读取后写入 Binding 或 Session。
- 保持无 `NEXUM_AI_USE` 时的默认最小权限行为。
- 让配置逻辑可单元测试，不依赖真实网络或真实 API Key。

**Non-Goals:**

- 不为生产 Runtime 自动读取 `NEXUM_AI_USE`。
- 不新增 Session 持久化字段或公共 Web API。
- 不在本次变更中实现 `web_fetch` 或其他搜索 Provider 的默认注入。

## Decisions

### Runtime 级绑定

在 Test Workbench 的 Runtime 创建选项中传入 Web Registry，并用 `runtimeBinding.search` 绑定 Provider `deepseek`。选择 Runtime 级而不是 UI 的 Session 级注入，是因为该变量是本地工作台启动配置，且可以让每个新建测试 Session 一致复用能力；生产 API 仍保持显式绑定。

### 延迟环境变量解析

Binding 使用 `{ source: "env", name: "NEXUM_AI_USE" }`。Registry 在执行请求时解析变量，避免把原始密钥复制进配置对象、Session 数据、日志或 Tool metadata。未设置变量时配置辅助函数返回 `undefined`，从而连 Provider 都不创建。

### 可测试的配置边界

将 `NEXUM_AI_USE` 到 `NexumWebBindingRegistryOptions | undefined` 的转换放入独立配置函数。测试只验证 Provider 注册、Binding metadata 和关闭语义；真实网络联调由开发者在启动工作台时选择性执行。

### Alternatives considered

- 在 `DeepSeekSearchProvider` 内部直接读取环境变量：会让 Integrations 隐式依赖进程环境，破坏 Web 模块的显式凭据边界。
- 在每次 `createSession` 时读取变量：会重复配置且不能表达“工作台启动时启用”的语义。
- 使用 `value` source 传入读取后的字符串：会扩大明文凭据在内存对象中的传播范围，因此不采用。

## Risks / Trade-offs

- [Risk] 真实 API Key 失效或网络不可达会导致实际搜索失败 → 配置单元测试使用注入 Provider/Fetch，不把外部网络作为 CI 前置条件；开发联调错误由已有稳定 Web error 处理。
- [Risk] `NEXUM_AI_USE` 容易被误解为开关 → README 和 `.env.example` 明确说明它的值就是 DeepSeek Search API Key。

## Migration Plan

无需迁移。开发者需要真实搜索时设置 `NEXUM_AI_USE` 后重新启动 `packages/nexum-test`；取消该变量并重启即可恢复默认关闭。
