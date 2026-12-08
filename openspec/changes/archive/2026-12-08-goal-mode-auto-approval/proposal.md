# Proposal

## Why

当前 Coding Task 在执行过程中可能因为主 Agent 或子 Agent 的工具权限请求暂停，用户必须手动处理每一次确认。用户需要一种明确的目标模式，让当前 Session 能够连续完成目标，同时保留默认的逐次审批行为。

## What Changes

- 为 Session 增加默认关闭的目标模式开关。
- 目标模式开启后，当前 Session 的 `ask` 权限请求自动允许，不生成待确认交互。
- 明确的 `deny` 权限策略继续生效。
- 子 Agent 创建时继承父 Session 的目标模式。
- 通过 Protocol、Server、Client 和 ChatSurface 提供 Session 级读取与切换能力。
- 在 README 中说明目标模式的范围、默认值、继承关系和安全边界。

## Capabilities

### New Capabilities

- `goal-mode`: 控制当前 Session 及其子 Agent 是否自动通过需要确认的工具权限请求。

### Modified Capabilities

<!-- 目标模式作为独立能力承载跨层行为，现有能力不新增独立 delta 文件。 -->

## Impact

- 影响 `nexum-core` 的 Session 记录、Session Service、Permission Broker 和 Subagent Coordinator。
- 影响 `nexum-protocol`、`nexum-server`、`nexum-client` 的 Session 公共契约。
- 影响 `nexum-chat-surface` 的 Composer 控件和交互状态。
- 增加 Core、Protocol、Server、Client、ChatSurface 与 README 的测试和文档覆盖。
