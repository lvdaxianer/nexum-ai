# Spec Delta

## ADDED Requirements

### Requirement: 首条用户 Prompt SHALL 只触发一次自动 Session 命名

当 Session 没有显式或手工名称、且 canonical 历史尚无用户消息时，服务 SHALL 使用配置的模型根据首条用户 Prompt 生成一次简短展示名称。显式创建名称、手工重命名或已经生成过的名称 SHALL 阻止自动命名；后续 Prompt SHALL 不再触发自动命名。

#### Scenario: 首条 Prompt 生成名称

- **WHEN** 默认名称 Session 收到首条非空 Prompt 且模型返回合法名称
- **THEN** 服务持久化模型名称并保留 Session ID、目录、模式和生命周期状态

#### Scenario: 显式名称不被模型覆盖

- **WHEN** Session 创建时已经提供名称并收到首条 Prompt
- **THEN** 服务不调用自动命名流程且保留显式名称

#### Scenario: 手工名称优先于异步结果

- **WHEN** 自动命名模型运行期间用户手工更新名称
- **THEN** 迟到的模型结果不得覆盖手工名称

#### Scenario: 后续 Prompt 不重新命名

- **WHEN** Session 已经存在用户消息或已经完成自动命名并收到后续 Prompt
- **THEN** 服务不再次调用自动命名模型

### Requirement: Session 名称更新 SHALL 通过有序事件通知订阅者

自动命名成功持久化后，服务 SHALL 在同一 Session 的事件流中发布 `session.name.updated`，事件 SHALL 包含新名称和 `updatedAt`，并使用 Session 事件序号。事件 SHALL 可通过现有 `afterSequence` 断线恢复机制重新读取。

#### Scenario: 在线页面收到名称更新

- **WHEN** 页面已订阅 Session SSE 且自动命名成功
- **THEN** 页面收到 `session.name.updated`，并能用事件中的 Session ID 和名称更新对应列表项

#### Scenario: 页面断线后恢复名称更新

- **WHEN** 名称事件在页面断线期间已持久化，页面使用最后事件序号重连
- **THEN** 页面收到该事件至多一次并恢复最新名称

#### Scenario: 标题模型失败

- **WHEN** 标题模型调用失败或返回空/超长/多行名称
- **THEN** 首条 Prompt 仍保持已接受，Session 保留原名称，且事件流不发布伪成功名称
