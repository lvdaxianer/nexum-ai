# Spec Delta

## MODIFIED Requirements

### Requirement: Tool execution SHALL have an observable terminal outcome

运行时 SHALL 为工具执行发布开始、完成、失败、超时和取消中的可观察状态。工具超时 SHALL 作为带有 `timeout` 状态的工具结果追加到当前模型上下文，并允许 Coding Loop 进入下一模型步骤；工具取消和不可恢复的工具失败仍 SHALL 进入 cancelled 或 failed 终态。晚到的工具结果 SHALL 不得覆盖已记录的超时结果。

#### Scenario: Tool timeout is recoverable

- **WHEN** 工具执行超过其工具级截止时间且父运行未被取消
- **THEN** Protocol SHALL 发布一次工具超时结果
- **AND** Coding Loop SHALL 将安全的超时摘要交给下一模型步骤，而不是直接终止父 Loop

#### Scenario: Tool timeout settles the run

- **WHEN** 工具执行超过截止时间
- **THEN** Protocol SHALL 发布工具超时结果并最终发布一次 `run.timeout` 或稳定的 failed 终态事件

#### Scenario: Tool cancellation remains terminal

- **WHEN** 用户取消正在执行的工具
- **THEN** Protocol SHALL 发布工具取消结果并最终发布一次 cancelled 终态事件

#### Scenario: Tool cancellation settles the run

- **WHEN** 用户取消正在执行的工具
- **THEN** Protocol SHALL 发布工具取消结果并最终发布一次 cancelled 的终态事件

#### Scenario: Cleanup itself exceeds its deadline

- **WHEN** 工具进程无法在优雅终止期限内退出
- **THEN** 运行时 SHALL 执行硬清理并发布稳定的清理失败摘要，不得把 Session 永久留在 running

#### Scenario: Overall timeout is resumable

- **WHEN** run 超过显式配置的整体截止时间
- **THEN** Protocol SHALL 发布 `run.timeout` 和 `NEXUM_RUN_TIMEOUT`
- **AND** Session SHALL 保留可继续的 canonical 上下文
- **AND** Application SHALL 不因该 timeout 自动取消仍在运行的子代理

