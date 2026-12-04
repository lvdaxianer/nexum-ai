# Spec Delta

## MODIFIED Requirements

### Requirement: 消息历史避免暴露临时注入内容和凭据

普通消息历史 SHALL 不返回默认角色提示词、Session 提示词、Skill 原文、项目上下文原文、Session Tool 定义或模型凭据；这些内容仍可在模型请求时由 Core 根据当前全局提示词、Session 配置、Skill 注册表、Session Tool binding store 和 Tool Provider 临时重建。Session Tool binding 的当前状态 SHALL 通过独立的 Session 状态查询恢复，不得从消息文本或 Tool call 历史推断。

#### Scenario: 查询包含临时上下文的 Session

- **WHEN** Core 曾为模型请求注入全局角色提示词、Session 提示词、Skill 或项目上下文
- **THEN** 消息历史不包含这些临时内容的原文，也不包含任何模型凭据

#### Scenario: 查询包含 Session Tools 的 Session

- **WHEN** Core 曾为 Session A 注入全局 Tool 与 Session Tool 的合并目录
- **THEN** canonical 消息历史不包含完整 Tool 定义、Provider 连接信息或凭据
- **AND** Session Tool 状态由独立的持久化 Port 提供
