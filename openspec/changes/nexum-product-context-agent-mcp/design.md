# Design

## Context

当前 Core 已有默认角色提示词注入点，Application 已有统一 Tool Registry、MCP Runtime 和远程/本地 MCP 连接能力，工作台也已有右下角 MCP 状态入口。缺口是：模型没有稳定的单产品边界，Agent 没有一个可直接调用的 MCP Registry 工具，具体 Provider 的名称解析与 Runtime 的实际状态之间也没有统一的适配边界。

本设计复用现有 Runtime 注册、状态快照和工具目录，不新增第二套 MCP 连接池，也不把配置来源或数据库记录当作运行时事实。

## Goals / Non-Goals

**Goals:**

- 在所有模型调用中注入一个稳定、通用、与具体 Provider 无关的 `nexum-ai` 产品上下文。
- 让 Agent 通过一个 `mcp_registry` Tool 完成注册、查询和恢复操作，并把结果映射到现有 Runtime MCP 状态。
- 用 canonical identity 统一名称别名，保证重复注册幂等、冲突注册可拒绝。
- 让远程 HTTP 与本地 stdio 继续使用同一 Runtime 注册模型，并保持凭据只进入 Credential Store。
- 让 Agent 操作完成后沿用现有状态事件/快照机制刷新右下角指标和抽屉。

**Non-Goals:**

- 不把 Context7、任何 MCP URL、API Key 或 Provider 专有话术写入产品上下文。
- 不读取或合并 Claude、Codex 等外部客户端配置作为 Runtime 注册事实。
- 不新增 MCP 公共 HTTP 路由；本次优先使用 Application 内部 Agent Tool，避免扩大公开契约。
- 不把 MCP Tool 数量当作 MCP Server 数量，也不改变现有 Session 范围隔离规则。

## Decisions

### 1. 产品上下文与领域能力分层

新增 Core 产品上下文常量/构建函数，由既有模型调用系统消息装配点统一注入。产品上下文只描述 `nexum-ai` 及其内部层次；MCP 领域规则放在 MCP Registry Tool 的描述和执行边界中。这样新增 Plugin、Model、Skill 或 MCP Provider 时，不需要修改产品身份文本。

备选方案是把所有领域说明拼进默认角色提示词，但这会让通用上下文随具体能力增长并造成术语漂移，因此不采用。

### 2. Agent 只暴露一个 MCP Registry Tool

在 Application Tool Registry 中增加 `mcp_registry` 内置 Tool。输入使用判别联合操作：`register` 携带远程 HTTP 或本地 stdio 配置，其他操作携带已解析的 server identity。执行时调用统一的 MCP Runtime 控制端口；Tool 输出只返回安全的 server 状态、计数和下一步建议。

备选方案是给 Agent 暴露 `mcp_add`、`mcp_retry` 等多个工具。多个工具会复制状态语义、扩大模型选择空间，并更容易出现注册与控制的口径不一致，因此不采用。

### 3. Provider 解析器只负责规范化，不拥有 Runtime 状态

新增通用解析器接口，把用户的 provider 名称、URL 或 stdio 命令解析为标准 `McpServerConfig`。解析器通过可注册的 Adapter/Provider 表选择具体实现；Context7 仅作为一个预置解析器/别名集合。解析器不连接、不计数、不保存状态，注册完成后所有状态都从 Runtime Registry 读取。

备选方案是让每个 Provider 自己维护连接与状态。这会重新产生多个事实来源，不能满足同一 Server 跨配置来源去重的约束，因此不采用。

### 4. canonical identity 由 Core 统一定义

名称规范化、别名映射和 scoped identity 计算放在 Core MCP 领域，Application 只传递已解析的配置。等价注册返回已有条目，冲突注册返回稳定冲突错误；Global 和 Session 仍使用现有 scoped identity 区分。

### 5. 凭据采用引用，不进入模型上下文

Agent Tool 输入允许描述“使用已配置凭据”或触发授权流程，但不接受、不回显、不写入模型消息的明文 token。HTTP header、Cookie、stdio env 和 OAuth token 继续由 Credential Store/现有安全边界管理；状态错误只返回脱敏摘要。

### 6. 禁用 Global 必须在工具层确认

`disable` 对 Global Server 返回需要确认的结构化结果，只有带确认标记的第二次调用才执行；Session Server 可直接执行其 scoped 操作。这样自然语言 Agent 与右侧抽屉共享同一 Runtime 规则，避免 Agent 绕过全局影响提示。

## Risks / Trade-offs

- [Provider 别名不完整] → 先提供通用名称规范化和明确的 unsupported-provider 错误；后续新增 Provider 只注册 Adapter，不修改产品上下文。
- [Runtime 注册成功但连接稍后失败] → Tool 立即返回 `pending`/`retrying` 等真实状态，并由现有 Runtime 事件驱动 UI 刷新，不把注册成功等同于连接成功。
- [重复自然语言请求] → Core 以 canonical scoped identity 和等价配置判断幂等；配置冲突返回稳定错误并保持旧条目。
- [外部配置中存在敏感参数] → 不把外部客户端配置作为默认导入路径；解析器只接收安全字段或 Credential Store 引用，状态和工具描述统一脱敏。
- [管理 Tool 被误当作普通 MCP Tool] → 保留 `NexumToolSource` 为 builtin，Tool 名称和状态摘要明确区分 MCP Server 与 Function Calling Tool。

## Migration Plan

1. 先新增产品上下文和通用 MCP Registry Tool 的 Core/Application 测试及实现，不修改现有公开 HTTP 路由。
2. 将现有 MCP Runtime 的重复注册行为接到 canonical identity 判定，保留已有 Global/Session 数据和右下角抽屉。
3. 注册 Context7 预置 Adapter 作为一个具体 Provider，用 Runtime 快照验证注册结果；无凭据时返回安全的授权/失败状态。
4. 通过 Agent Tool 完成一次注册、重试、禁用和恢复验证，再执行完整检查。
5. 回滚时移除 Agent Tool 注册和 Provider Adapter；既有 MCP Runtime 注册与 UI 状态契约保持可用。

## Open Questions

无。Context7 的具体授权方式可以在不改变本设计和公开行为契约的前提下，由对应 Adapter 后续接入现有 Credential/OAuth 流程。
