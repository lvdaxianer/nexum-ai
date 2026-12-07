# Spec Delta

## MODIFIED Requirements

### Requirement: PostgreSQL Session 删除 SHALL 具备有限锁等待和一致性

PostgreSQL Persistence SHALL 在单一事务中删除目标 Session 及其全部后代 Session，并清理每个待删除 Session 的消息、交互、执行、事件、事件序号、Session Skill/Tool binding、子代理和无外键记录；任意步骤失败时事务 SHALL 整体回滚。

#### Scenario: 删除父 Session 的完整持久化树

- **WHEN** 非运行中的父 Session 拥有一个或多个已结束后代 Session
- **THEN** PostgreSQL 在同一事务中删除父 Session、子 Session 和全部关联持久化状态
- **AND** 其他无关 Session 的数据保持不变

#### Scenario: 删除关联持久化状态

- **WHEN** 非运行中的 Session 被删除
- **THEN** PostgreSQL 组合 SHALL 清理消息、交互、执行、事件、事件序号、Session Skill/Tool binding、子代理和记录
- **AND** 其他 Session 的数据保持不变

#### Scenario: 活动执行阻止删除

- **WHEN** Session 存在活动执行声明或仍处于运行状态
- **THEN** 删除 SHALL 在进入数据库清理前返回稳定的 Session 运行冲突
- **AND** 不得部分删除该 Session 的数据

#### Scenario: 锁等待超时回滚

- **WHEN** 删除事务无法在锁等待上限内取得所需锁
- **THEN** PostgreSQL SHALL 回滚本次事务并返回 caller-safe 的持久化错误
- **AND** Session 及其关联状态仍可被后续重试读取

#### Scenario: 子 Session 运行保护

- **WHEN** 删除范围内任一子 Session 存在活动执行声明
- **THEN** 删除 SHALL 在数据库清理前被拒绝
- **AND** 父 Session、后代 Session 及其关联数据均保持不变
