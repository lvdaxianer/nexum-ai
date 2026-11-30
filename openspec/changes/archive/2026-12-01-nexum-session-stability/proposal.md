# Proposal

## Why

Nexum 的 Agent Session 在连接断开、运行超时、重复取消和 loop 替换等边界条件下，当前缺少稳定且可恢复的生命周期语义，导致 SSE 可能静默断开、调用方无法区分失败原因，且运行上下文与工具目录存在串扰风险。40 环境已出现这些故障，需要在 Nexum 内建立可取消、可重连、可审计并且向后兼容的执行边界。

## What Changes

- 为一次 Agent run 增加有界的整体超时、取消和断开分类，并提供稳定的公共错误码。
- 让 runtime.prompt、runtime.cancel 和当前 codingLoop 始终指向同一个可替换的 loop 实例；cancel 具备幂等语义。
- 为 SSE 增加结构化连接/heartbeat/断开/终态事件、有限重连、指数退避和游标去重。
- 支持按 workflow 注入显式 tool catalog；DIX-only workflow 不自动合并 Host Tool，并在执行层拒绝未声明工具。
- 为 session/run/tool 事件传播 requestId、traceId、sessionId 和可选 workflowId，记录安全运行摘要和稳定 failure fingerprint。
- 补充 Core、Application、Server、Client、Protocol 的回归测试，覆盖超时、取消、重连、目录隔离、关联字段和稳定指纹。
- 不修改 weave-agent、DIX HTTP body 契约或 DIX CQ-01～CQ-10 规则。

## Capabilities

### New Capabilities

- `session-transport-recovery`: Session SSE 的结构化传输状态、有限重连、游标恢复和明确的 transport/session 错误。
- `execution-traceability`: Agent 执行上下文传播、安全摘要、终态分类和稳定失败指纹。

### Modified Capabilities

- `headless-session-control`: 补充幂等取消、断线恢复和稳定 Session/run 终态语义。
- `nexum-run-lifecycle`: 补充 run timeout、cancel、disconnect 的可区分生命周期以及固定事件顺序。
- `session-tool-runtime`: 补充 workflow 级显式 catalog 和 DIX-only Tool 隔离要求。

## Impact

影响 `packages/nexum-core`、`packages/nexum-application`、`packages/nexum-server`、`packages/nexum-client` 和 `packages/nexum-protocol` 的 runtime、session、SSE、错误与 Tool catalog API，以及对应测试。Protocol/Server 对外字段采用向后兼容的新增方式；若仓库存在对应生成入口，将按项目规则重新生成 Client。不会修改 weave-agent 或 DIX 后端契约。
