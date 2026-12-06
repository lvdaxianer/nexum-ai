# Spec Delta

## ADDED Requirements

### Requirement: PostgreSQL Session 删除 SHALL 具备有限锁等待和一致性

PostgreSQL Persistence SHALL 在单一事务中删除 Session 关联状态，并为可能等待并发写入的删除操作设置有限锁等待；超出边界时事务 SHALL 回滚并返回稳定、可恢复的错误。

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
