# Spec Delta

## MODIFIED Requirements

### Requirement: Continue SHALL reuse the existing conversation context

Protocol SHALL provide from the last continuable context a versioned operation that starts a new Attempt; the operation SHALL not implicitly append a duplicate user Prompt and MUST accept a caller-supplied idempotency identity. Repeated requests with the same identity and equivalent input SHALL return the original admission or execution result, while a different identity SHALL be protected by Session concurrency control.

#### Scenario: Continue a failed model run

- **WHEN** 用户对一个已失败但仍有可继续上下文的 Session 发起 continue
- **THEN** Core SHALL 从既有消息历史继续调用模型，并发布新的 runID 或 attempt 身份

#### Scenario: Duplicate continue request

- **WHEN** 同一请求身份的 continue 被提交多次
- **THEN** Server SHALL 返回同一受理结果或当前运行冲突，不得创建两个并发运行

#### Scenario: Continue has no answerable context

- **WHEN** Session 历史末尾没有 user 或 tool result 等可继续消息
- **THEN** Core SHALL 返回稳定的不可继续错误，并不得调用模型或工具

#### Scenario: Continue identity is reused with different input

- **WHEN** 调用方使用已存在的 continue 幂等身份提交不同的 workflow 或请求上下文
- **THEN** Server SHALL 返回稳定的幂等冲突错误，并保持原 Attempt 不变
