# session-prompt Specification

## Purpose

让每个 Nexum Session 能够拥有独立、可持久化的提示词，并在不污染对话历史的前提下与现有全局角色提示词共同影响后续模型执行。

## Requirements

### Requirement: Session SHALL manage an optional session prompt

服务 SHALL 为 Session 提供可选的会话提示词，并支持在创建时设置、读取、更新和清空。空白字符串 SHALL 被视为未设置。

#### Scenario: 创建时设置会话提示词

- **WHEN** 创建请求携带非空 `sessionPrompt`
- **THEN** 服务持久化该提示词并在 Session 快照中返回它

#### Scenario: 更新会话提示词

- **WHEN** 调用方为已存在的 Session 提交新的非空提示词
- **THEN** 服务持久化新值并在后续 Session 快照中返回新值

#### Scenario: 清空会话提示词

- **WHEN** 调用方提交空字符串或 `null`
- **THEN** 服务清除该 Session 的会话提示词并返回未设置状态

### Requirement: Session prompt SHALL be validated at the management boundary

服务 SHALL 在提示词管理入口校验输入类型和长度；非法输入 SHALL 返回 caller-safe 参数错误，且不得改变已有提示词。

#### Scenario: 拒绝非字符串提示词

- **WHEN** 创建或更新请求的 `sessionPrompt` 不是字符串或 `null`
- **THEN** 服务返回稳定的参数错误，且 Session 数据保持不变

#### Scenario: 拒绝超长提示词

- **WHEN** 提交的提示词超过服务声明的最大字符数
- **THEN** 服务返回稳定的参数错误，且不保存部分内容

### Requirement: Session prompt SHALL be injected as temporary model context

每次新建、恢复、继续或压缩后的模型请求 SHALL 注入当前 Session 提示词；它 SHALL 与全局角色提示词分开保留、按全局提示词在前的顺序提供，并且不得写入 canonical 消息历史。

#### Scenario: 模型请求同时包含两层提示词

- **GIVEN** 全局角色提示词和 Session 提示词均已设置
- **WHEN** Nexum 组装模型请求
- **THEN** 请求包含全局提示词和 Session 提示词两个独立的 system context，且全局提示词位于前面

#### Scenario: 没有 Session 提示词时保持全局行为

- **GIVEN** Session 未设置会话提示词
- **WHEN** Nexum 组装模型请求
- **THEN** 请求仍包含全局角色提示词，且不生成空的 Session system context

#### Scenario: 临时提示词不进入历史

- **WHEN** 客户端读取 Session canonical 消息历史
- **THEN** 历史不包含全局角色提示词或 Session 提示词的临时注入副本

### Requirement: Prompt updates SHALL apply at the next execution boundary

提示词更新 SHALL 不打断正在执行的模型请求；当前执行使用开始时读取的提示词快照，更新后的提示词从下一次模型执行开始生效。

#### Scenario: 运行中更新不改变当前请求

- **GIVEN** Session 正在执行且模型请求已开始
- **WHEN** 调用方更新该 Session 的提示词
- **THEN** 当前模型请求继续使用原提示词快照，下一次执行使用更新后的值
