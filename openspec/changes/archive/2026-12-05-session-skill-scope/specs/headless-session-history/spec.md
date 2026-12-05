# Spec Delta

## MODIFIED Requirements

### Requirement: 消息历史避免暴露临时注入内容和凭据

普通消息历史 SHALL 不返回默认角色提示词、Session 提示词、Skill 原文、项目上下文原文、Session Skill binding 内容、Session Tool 定义或模型凭据；这些内容仍可在模型请求时由 Core 根据当前全局提示词、Session 配置、Skill 注册表、Session Skill binding store、Session Tool binding store 和 Tool Provider 临时重建。Session Skill 和 Session Tool 的当前状态 SHALL 通过独立的 Session 状态查询恢复，不得从消息文本或 Tool call 历史推断。

#### Scenario: 查询包含临时上下文的 Session

- **WHEN** Core 曾为模型请求注入全局角色提示词、Session 提示词、全局 Skill、Session Skill 或项目上下文
- **THEN** 消息历史不包含这些临时内容的原文，也不包含任何模型凭据

#### Scenario: 查询包含 Session Skills 的 Session

- **WHEN** Session A 已持久化启用 Skill `review`
- **THEN** canonical 消息历史不包含 `review` 的指令文件内容
- **AND** Session Skill 状态由独立的持久化 Port 提供

#### Scenario: 查询包含 Session Tools 的 Session

- **WHEN** Core 曾为 Session A 注入全局 Tool 与 Session Tool 的合并目录
- **THEN** canonical 消息历史不包含完整 Tool 定义、Provider 连接信息或凭据
- **AND** Session Tool 状态由独立的持久化 Port 提供

### Requirement: Session Tool catalog SHALL be recoverable without rewriting message history

After a Session is selected or refreshed, the Runtime SHALL restore the Session's current Skill and Tool binding metadata, reconcile enabled Skills with the current Registry, and build the next model context from global Skills, enabled Session Skills, global Tools, and active Session Tools. The Runtime SHALL apply changed Skill instructions and newly declared Tools to the next model request.

#### Scenario: Refresh restores global and Session Tools

- **GIVEN** Session A previously activated a Skill with `dx_create_dip` and enabled Skill `review`
- **WHEN** the client reloads Session A
- **THEN** the next model request contains the current global Tool catalog, `dx_create_dip`, and `review` instructions
- **AND** no Skill or Tool definition is duplicated in canonical message history

#### Scenario: Refresh applies a changed Skill

- **GIVEN** Session A has a persisted enabled binding for `review`
- **AND** the current Registry digest for `review` has changed
- **WHEN** Session A is refreshed before its next model request
- **THEN** the binding is reconciled to the current digest
- **AND** the next request uses the current Skill instructions without rewriting prior messages

#### Scenario: Historical Tool calls remain readable

- **GIVEN** a previous model request called a Tool that is removed from the current Skill declaration
- **WHEN** the client loads canonical history
- **THEN** the historical Assistant Tool call and Tool result remain in order
- **AND** the removed Tool is not offered to a new model request

#### Scenario: Historical Skill metadata remains readable

- **GIVEN** a previous user message was submitted with an explicit Skill record
- **WHEN** the client loads canonical history
- **THEN** the selected Skill ID and mention metadata remain attached to that user message
- **AND** the current Session Skill binding does not overwrite or duplicate the historical metadata
