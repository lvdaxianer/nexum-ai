# Spec Delta

## Purpose

让一个长期 Chat Session 在 Prompt、Continue 和重启恢复期间使用可审计且一致的模型配置，避免运行中的全局默认模型变化改变既有会话语义。

## ADDED Requirements

### Requirement: Session SHALL retain a model snapshot

Session MUST 保存其生效模型的稳定身份和配置摘要；后续执行 SHALL 使用该快照，除非调用方通过明确的 Session 级操作更换模型。

#### Scenario: First prompt binds the model

- **WHEN** Session 首次接受 Prompt 且尚未绑定模型
- **THEN** Runtime 保存当前模型身份和配置摘要，并将其用于本次及后续执行

#### Scenario: Default model changes

- **WHEN** Runtime 默认模型在 Session 已绑定后发生变化
- **THEN** 该 Session 的下一次 Prompt、Continue 和 Recovery 仍使用原模型快照

#### Scenario: Restart restores the snapshot

- **WHEN** Runtime 重启并读取已有 Session
- **THEN** Session 返回原模型快照，恢复执行不得重新选择当前默认模型

### Requirement: Session model changes SHALL be explicit and auditable

Session 级模型变更 MUST 通过明确的 API 完成，并 SHALL 产生包含旧模型、新模型、操作者关联和时间的安全审计事件。

#### Scenario: Change model while idle

- **WHEN** 调用方对 idle 或终态 Session 请求更换可用模型
- **THEN** Runtime 保存新的模型快照并发布可查询的模型变更事件

#### Scenario: Reject model change while running

- **WHEN** 调用方对 running Session 请求更换模型
- **THEN** Runtime 返回稳定冲突错误，当前执行和模型快照保持不变

### Requirement: Unavailable snapshot models SHALL fail without corrupting history

当模型快照不可用、认证失败或上游失败时，Runtime SHALL 返回稳定错误，并保留已有 Session、消息、事件和模型快照。

#### Scenario: Snapshot model is unavailable

- **WHEN** Session 继续执行时绑定模型不可用
- **THEN** Runtime 返回模型不可用错误，Session 历史保持可读，且不得静默切换到另一个模型
