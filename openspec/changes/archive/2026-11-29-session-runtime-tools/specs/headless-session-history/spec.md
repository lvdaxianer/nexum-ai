# headless-session-history Specification Delta

## MODIFIED Requirements

### Requirement: 消息历史避免暴露临时注入内容和凭据

普通消息历史 SHALL 不返回默认角色提示词、Skill 原文、项目上下文原文、Session Tool 定义或模型凭据；这些内容仍可在模型请求时由 Core 根据当前 Skill 注册表、Session Tool binding store 和 Tool Provider 临时重建。Session Tool binding 的当前状态 SHALL 通过独立的 Session 状态查询恢复，不得从消息文本或 Tool call 历史推断。

#### Scenario: 查询包含临时上下文的 Session

- **WHEN** Core 曾为模型请求注入角色提示词、Skill 或项目上下文
- **THEN** 消息历史不包含这些临时内容的原文，也不包含任何模型凭据

#### Scenario: 查询包含 Session Tools 的 Session

- **WHEN** Core 曾为 Session A 注入全局 Tool 与 Session Tool 的合并目录
- **THEN** canonical 消息历史不包含完整 Tool 定义、Provider 连接信息或凭据
- **AND** Session Tool 状态由独立的持久化 Port 提供

## ADDED Requirements

### Requirement: Session Tool catalog SHALL be recoverable without rewriting message history

After a Session is selected or refreshed, the Runtime SHALL restore the Session's current Tool binding metadata, reconcile it with the current Skill digest and declaration, and build the next model Tool catalog from global Tools plus active Session Tools. The Runtime SHALL apply newly declared Tools immediately to the next model request.

#### Scenario: Refresh restores global and Session Tools

- **GIVEN** Session A previously activated a Skill with `dx_create_dip`
- **WHEN** the client reloads Session A
- **THEN** the next model request contains the current global Tool catalog and `dx_create_dip`
- **AND** no Tool definition is duplicated in canonical message history

#### Scenario: Refresh applies a changed Skill

- **GIVEN** persisted Session A binding contains `A`, `B`, `C`
- **AND** the current Skill declares `A`, `D`
- **WHEN** Session A is refreshed before its next model request
- **THEN** `A` and newly declared `D` are available
- **AND** `B` and `C` are unavailable without rewriting prior messages

#### Scenario: Historical Tool calls remain readable

- **GIVEN** a previous model request called a Tool that is removed from the current Skill declaration
- **WHEN** the client loads canonical history
- **THEN** the historical Assistant Tool call and Tool result remain in order
- **AND** the removed Tool is not offered to a new model request
