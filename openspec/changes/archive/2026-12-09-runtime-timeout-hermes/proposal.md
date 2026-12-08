# Proposal

## Why

当前工具超时会直接抛出并终止父 Coding Loop，整体运行超时还会把父 Session 的子代理一起关闭；同时模型工具目录仍暴露 `subagent_collect`，导致父 Agent 需要主动轮询而不是由 Runtime 在安全边界自动接收结算。页面上的表现就是“工具执行结束但状态仍执行中”、随后整个 Loop 超时，最终只能让用户点击继续。

## What Changes

- 工具超时转换为可观察的工具结果，父 Coding Loop 将带着“结果未知”的安全摘要继续下一步模型决策；工具取消和非超时失败仍保持终止语义。
- 整体运行时限保持显式、可配置的安全边界；整体超时允许 Session 以可继续事实结束，并且不因超时关闭仍在运行的子代理。
- 子代理结算在父 Session 运行期间先持久化到父消息历史，在父运行安全边界后自动续跑，不启动并发父运行；超时后的父 Session 保留可恢复的通知，但不重复自动续跑。
- 新模型工具目录只暴露 `subagent` 与 `subagent_fork`，明确要求“只剩等待时结束当前回合”；`subagent_collect` 保留为历史调用和断线恢复的兼容兜底。
- 默认子代理并发上限提升到至少 5，支持页面验收中的多个 one-shot 子代理并行启动。

## Capabilities

### New Capabilities

- `runtime-timeout-recovery`: 工具和整体运行超时的可观察、可恢复边界。

### Modified Capabilities

- `nexum-run-lifecycle`: 工具超时不再必然终止父 Loop，整体超时保持可继续。
- `subagent-runtime`: 子代理结算由 Runtime 自动推送并在安全边界续跑，模型目录不再要求主动 collect。

## Impact

- 影响 `packages/nexum-core` 的 Coding Loop 与子代理协调器、`packages/nexum-application` 的 Loop 编排和本地工具目录。
- 影响 Core/Application 的回归测试、OpenSpec 运行时契约和页面组合验收。
- 不新增 HTTP 路由，不改变既有 `subagent_collect` 执行兼容性，不修改前端 API 形状。
