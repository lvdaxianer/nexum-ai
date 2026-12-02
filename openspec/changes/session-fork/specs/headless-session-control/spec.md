# Spec Delta

## MODIFIED Requirements

### Requirement: 页面可以管理 Session 生命周期

Headless Service SHALL 提供创建、列出、查询、Fork 和取消 Session 的稳定接口，页面 SHALL 能基于这些接口选择当前任务并显示其目录与生命周期状态。Fork SHALL 返回一个新的稳定 Session ID，并将新 Session 初始化为 `idle`。

#### Scenario: 创建并选中 Session

- **WHEN** 用户在页面提交一个可读写的工作目录
- **THEN** 页面创建 Session、将其设为当前 Session，并显示 `idle` 状态

#### Scenario: 列出并切换历史 Session

- **WHEN** 页面请求 Session 列表并选择其中一个 Session
- **THEN** 页面显示该 Session 的目录、状态，并重新连接该 Session 的事件流

#### Scenario: Fork 并选中新 Session

- **WHEN** 用户对已有 Session 执行 Fork
- **THEN** 服务创建一个拥有不同 ID 的新 Session，页面可以将其设为当前 Session，并显示 `idle` 状态

#### Scenario: 拒绝无效工作目录

- **WHEN** 用户提交不存在、非绝对路径或不可读写的目录
- **THEN** 服务返回稳定的 caller-safe 错误，页面保留用户输入并提示可恢复原因

