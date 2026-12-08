# Proposal

## Why

当前删除 Session 时，父 Session 或子 Session 仍在运行会让删除请求进入等待状态，页面可能长期停留在“删除中”，用户无法判断下一步操作。删除操作需要先明确发现活动 Session 树，再由用户确认是否停止父子 Session，停止完成后才执行删除。

## What Changes

- 删除请求在有限时间内完成前置检查；检测到活动运行时立即返回稳定的运行冲突，不再把删除请求无限排队等待。
- 应用层在确认删除失败为活动冲突后，展示“是否停止并删除父子 Session”的明确确认流程。
- 用户确认后，应用层同时处理父 Session 和全部后代 Session 的停止，等待目标进入终态后再重试删除。
- 任一停止、等待或删除步骤失败时，恢复可操作状态，保留 Session 和确认上下文，并展示可恢复的失败提示。
- 协议层继续复用现有 Session 取消、子代理取消和 Session 删除接口及稳定错误码，不新增跨层业务语义。
- 核心层负责删除前的非阻塞活动检查、排队操作中的二次校验，以及父子 Session 树删除的一致性。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `headless-session-control`: 修改 Session 删除的冲突返回、父子 Session 停止确认、有限等待和失败恢复要求。
- `subagent-runtime`: 修改子代理目录相关的 Session 删除交互，使父 Session 删除时能够识别并停止完整的子代理 Session 树。

## Impact

- 应用层：Session 删除确认、停止等待、重试和失败恢复状态。
- 协议层：保持现有 Session cancel、subagent cancel、Session delete 的请求和稳定错误契约不变，仅补充覆盖测试与文档约束。
- 核心层：Session 删除前置检查与排队竞态处理，复用现有执行占用和父子树级联删除能力。
- 测试：核心删除非阻塞测试、父子 Session 停止后删除的应用层交互测试，以及删除失败恢复测试。
