# Proposal

## Why

Session 首次收到用户任务时只有目录名或手工名称，宿主页面无法获得后端异步生成的任务摘要，导致会话列表和聊天标题长期显示过时信息。当前 SSE 已经支持按 Session 顺序投递事件，因此需要把一次性自动命名纳入同一条可靠事件链路。

## What Changes

- 首条用户 Prompt 触发一次模型标题生成；显式名称或后续手工重命名优先，后续 Prompt 不再自动改名。
- 持久化名称来源并提供仅默认名称可使用的原子生成更新，避免异步模型结果覆盖用户手工修改。
- 新增 `session.name.updated` Protocol 事件，携带新名称和更新时间，并通过现有 Session SSE 推送及断线游标恢复。
- ChatSurface 暴露名称更新回调；宿主工作台按稳定 Session ID 增量更新列表和当前标题。
- 标题生成失败只记录 caller-safe 诊断，不阻塞首条 Prompt 或聊天运行。

## Capabilities

### New Capabilities

- 无。本次行为属于现有 Session 控制和 ChatSurface 能力的扩展。

### Modified Capabilities

- `headless-session-control`: 增加首条 Prompt 的一次性自动命名、名称更新事件和手工命名优先级。
- `chat-surface`: 增加宿主对异步 Session 名称更新的 typed callback 和增量同步行为。

## Impact

- `packages/nexum-core`：Session 名称来源、原子生成更新和标题生成端口类型。
- `packages/nexum-application`：使用当前 ModelPort 创建一次性 Session 标题生成器。
- `packages/nexum-protocol`：新增事件类型和事件数据类型。
- `packages/nexum-server`：首条 Prompt 后启动标题生成、持久化结果并发布 SSE 事件。
- `packages/nexum-chat-surface` 与 `packages/nexum-test`：消费事件并按 ID 增量更新 UI。
- 需要执行 Protocol/Client 生成链路和 Core、Application、Server、ChatSurface 测试。
