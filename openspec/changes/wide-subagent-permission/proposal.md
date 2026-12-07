# Proposal

## Why

宽屏 ChatSurface 在子代理等待权限时只显示“等待权限”和空白实时输出抽屉，用户无法在当前界面看到请求详情或作出决定。该状态会阻塞子代理运行，也没有告诉用户下一步应在哪里操作。

## What Changes

- 宽屏子代理实时抽屉直接显示待审批权限的动作、资源和原因。
- 在抽屉内提供“允许一次”“始终允许”和“拒绝”三个审批动作，并沿用现有防重复提交和失败提示。
- 权限请求列表加载失败时在抽屉中显示可理解、可恢复的错误，而不是保持空白等待状态。
- 保持窄屏子代理面板和普通 Session 权限卡片的现有行为。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 宽屏子代理权限等待状态必须在当前抽屉内保持可见且可审批。
- `subagent-runtime`: 子代理权限等待状态必须向页面提供可操作的审批入口，而不是只有状态摘要。

## Impact

- 修改 `packages/nexum-chat-surface/src/chat-surface.tsx` 和相关样式。
- 增加 ChatSurface 交互测试，覆盖宽屏抽屉权限展示、审批回调和错误状态。
- 不修改 HTTP 路径、Protocol DTO 或运行时权限语义。
