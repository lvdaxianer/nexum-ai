# Proposal

## Why

ChatSurface 当前把主会话历史回显和向上翻页固定为每页 50 条，宿主无法根据容器尺寸、设备性能或业务场景调整首次加载量。需要提供一个小而明确的组件级配置，并把默认值降为 20 条，以减少首次回显的网络、内存和渲染成本。

## What Changes

- 为 ChatSurface 增加可选的历史消息分页大小配置。
- 将 ChatSurface 主会话历史回显、恢复、刷新和向上翻页的默认分页大小调整为 20 条。
- 保留服务端 messages API 现有默认值和 1～100 的请求范围；本变更不修改 Protocol、Server 或生成 Client。
- 更新 ChatSurface README，说明配置项、默认值、取值范围和分页行为。
- 为默认值、自定义值和分页调用路径补充测试。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: 主会话历史加载 SHALL 支持宿主配置每页消息数，并默认使用 20 条。

## Impact

- 影响 `packages/nexum-chat-surface` 的 Solid 组件属性、历史加载流程和测试。
- 更新 `packages/nexum-chat-surface/README.md`，必要时同步相关中文模块文档中的示例。
- 不新增运行时依赖，不改变 HTTP API、Protocol 或 Server 行为。
