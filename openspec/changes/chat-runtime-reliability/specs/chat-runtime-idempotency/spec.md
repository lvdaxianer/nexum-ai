# Spec Delta

## Purpose

为 Chat Runtime 的可重试写操作提供持久化、可查询且不会重复产生消息或 Session 的幂等契约，覆盖网络超时、客户端重试和 Runtime 重启场景。

## ADDED Requirements

### Requirement: Prompt submission SHALL be idempotent

Prompt 请求 MUST 接受调用方提供的幂等身份，并在同一 Session 范围内持久化请求摘要、受理状态和执行身份。

#### Scenario: Retry after an accepted response is lost

- **WHEN** 客户端使用相同幂等身份重试一个已经受理的 Prompt
- **THEN** Runtime 返回第一次受理的执行身份和状态，不追加第二条用户消息，也不启动第二个执行

#### Scenario: Same key with different content

- **WHEN** 客户端使用已存在的幂等身份提交不同 Prompt 内容或不同 Session
- **THEN** Runtime 返回稳定的幂等冲突错误，并保持第一次请求的历史和执行不变

#### Scenario: Idempotency survives restart

- **WHEN** Prompt 已提交后 Runtime 重启，客户端再次使用相同幂等身份请求
- **THEN** Runtime 从持久化记录返回原请求的安全状态，不把重试当成新 Prompt

### Requirement: Fork submission SHALL be idempotent

Fork 请求 MUST 接受调用方提供的幂等身份，并将幂等身份与唯一目标 Session 绑定。

#### Scenario: Retry after a fork response is lost

- **WHEN** 客户端使用相同幂等身份重试一个已经完成的 Fork
- **THEN** Runtime 返回同一个目标 Session，而不是创建第二个 Fork Session

#### Scenario: Concurrent duplicate forks

- **WHEN** 多个请求同时使用同一个幂等身份 Fork 同一源 Session
- **THEN** Runtime 最终只创建一个目标 Session，所有请求返回同一目标身份或同一稳定冲突结果

#### Scenario: Fork key is retained after restart

- **WHEN** Fork 已提交后 Runtime 重启，客户端再次使用相同幂等身份请求
- **THEN** Runtime 能查询到原目标 Session，并不得产生新的目标 Session

### Requirement: Idempotency responses SHALL be caller-safe

幂等查询和冲突响应 SHALL 返回稳定的 `errorCode`、`message`、`traceId` 和协议版本；不得暴露内部锁、数据库字段、凭据或原始异常。

#### Scenario: Conflict response is stable

- **WHEN** 幂等身份与请求内容不匹配
- **THEN** 响应返回 `NEXUM_IDEMPOTENCY_CONFLICT` 和明确的 HTTP 冲突状态，不包含内部实现细节
