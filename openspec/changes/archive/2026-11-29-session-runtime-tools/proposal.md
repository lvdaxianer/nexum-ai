# Proposal

## Why

Nexum 当前只能把 Skill 作为临时提示词注入模型，Runtime Tool 目录仍然是全局的，导致不同 Session 无法安全地拥有不同 Tool 集合。Skill 更新、Session 刷新或服务重启后，也没有可恢复的 Session Tool 绑定状态。

本变更为 Skill 增加机器可读的 Tool 声明，并通过可替换的 Persistence Port 保存 Session 绑定；模型每次请求前动态合并全局 Tool 与当前 Session Tool，同时支持本地函数、MCP、HTTP 等不同 Tool Provider。

## What Changes

- 扩展 `SKILL.md` frontmatter，支持按 Provider 分组声明多个 Tool。
- 在 Core 定义通用 `NexumToolBinding`、Skill Tool Provider 和 Session Tool Binding Store 契约。
- 在 Application 实现 Session 级 Tool Resolver、Scope 隔离、懒加载和执行前校验。
- Skill 激活、Session 恢复或下一次 Prompt 前自动比较 Skill digest，自动生效新增 Tool，立即撤销已删除 Tool，并保留 revision 历史。
- 每次模型调用前将全局 Tool 与当前 Session Tool 合并到 `ModelPrompt.tools`。
- 让 Memory、File、SQLite 等 Persistence Adapter 实现同一个 Session Tool Binding Port；Core 和 Application 不依赖具体存储技术。
- 记录 Skill Tool 激活、变更、调用和结果事件；不持久化执行函数、MCP 连接、HTTP 客户端或凭据。
- 增加本地 Tool、MCP Tool 和 HTTP Tool 的 Provider 案例、测试和中英文能力文档。

## Capabilities

### New Capabilities

- `session-tool-runtime`: 提供 Skill 驱动的 Session Tool 声明、Provider 懒加载、Scope 隔离、自动同步和模型 Tool Catalog 合并能力。

### Modified Capabilities

- `headless-skill-invocation`: Skill 激活结果需要携带并处理 Skill 声明的 Tool 引用，且 Tool 激活继续遵守现有 Permission 和工具边界。
- `headless-skill-registry`: Skill Registry 需要解析并校验 `SKILL.md` 中的 Tool 声明，同时将 Tool 声明纳入 Skill digest 和安全摘要。
- `persistence-adapters`: Persistence 组合需要提供 Session Tool Binding Port，但具体实现仍由各适配器负责。
- `headless-session-history`: Session 回显需要能够区分 canonical 消息历史与可恢复的 Session Tool 绑定，不把 Tool 定义或 Skill 原文伪装成聊天消息。

## Impact

- 影响 `packages/nexum-core` 的 Skill、Tool、Coding Loop 和 Persistence Port 契约。
- 影响 `packages/nexum-application` 的 Runtime 组合、Skill 激活和 Tool Registry。
- 影响 `packages/nexum-persistence`、`packages/nexum-persistence-file`、`packages/nexum-persistence-memory` 和 `packages/nexum-persistence-sqlite` 的持久化组合。
- 影响 Skill Registry、ModelPrompt Tool Catalog、Runtime 事件和相关测试。
- 第一阶段不新增独立的远程 HTTP Tool 管理 API；HTTP 作为受信任 Provider 的实现案例接入统一 Tool Binding。
- 不执行 Skill 目录中的任意脚本，不把 Tool 实现或凭据写入持久化数据。
