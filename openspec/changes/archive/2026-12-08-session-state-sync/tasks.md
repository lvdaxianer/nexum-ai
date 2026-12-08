# Tasks

## 1. Core 父子终态收敛

- [x] 1.1 在 Coding Loop 的完成、取消、timeout 和失败路径统一调用父终态清理 hook，确保直接子代理先进入可观察终态；通过 Core 生命周期回归测试验证父 timeout/失败不会留下运行中或等待权限的 child。
- [x] 1.2 验证子代理收敛的幂等性、终态原因和父事件 settled 摘要；运行 `bun test test/subagent-coordinator.test.ts` 与受影响的 Core 测试。

## 2. ChatSurface 快照同步

- [x] 2.1 修改事件 gap 恢复流程，刷新 state/messages/pending interactions/subagent catalog；同步失败保留最后真实业务状态并提供显式 retry；通过 ChatSurface recovery 回归测试验证不会伪造 `failed`。
- [x] 2.2 验证 terminal snapshot、gap recovery、重连去重和重试不会重复 Prompt/工具调用；运行 `bun test test/event-recovery.test.ts` 与受影响的 ChatSurface 测试。

## 3. 集成验证与交付

- [x] 3.1 对照本变更 specs、design 和实现逐项审计，运行受影响包的 typecheck、focused tests、broader tests 以及仓库级 `bun run check`。
- [x] 3.2 完成 code-review-spec、后端可靠性和前端交互审查，修复发现项并复验；确认 OpenSpec 任务、工作树和集成分支状态满足提交与合并门禁。

## Workflow follow-up

- OpenSpec 变更完成后执行归档，并验证归档结果仍包含父子终态收敛与客户端快照同步契约。
