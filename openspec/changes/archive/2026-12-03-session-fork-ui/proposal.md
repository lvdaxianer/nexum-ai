# Proposal

## Why

服务端和客户端已经提供 Session Fork 能力，但工作台左侧的 Session 列表没有可发现的操作入口，用户只能通过 API 使用该能力。截图中的会话卡片已经具备状态、模式和列表操作区域，适合补充一个面向单个 Session 的 Fork 菜单项。

## What Changes

- 在每个 Session 卡片上增加独立的 `⋯` 操作按钮和菜单。
- 菜单提供“Fork 会话”操作；请求使用现有实验性 Session Fork API，不新增协议接口。
- Fork 成功后将新 Session 增量加入左侧列表、自动选中新 Session，并显示默认名称 `原会话名 (Fork)`。
- Fork 请求进行期间禁用同一张卡片的重复操作，失败时保留原列表和当前选择并展示可重试反馈。
- 保持现有卡片点击切换、全局 Session 操作、删除和重命名行为不变。

## Capabilities

### New Capabilities

<!-- 本次仅补齐现有能力的页面实现，不引入新的独立能力规格。 -->

### Modified Capabilities

- `headless-session-control`: 页面实际提供对已有 Session 执行 Fork、接收新快照并选中新 Session 的交互。

## Impact

- 主要影响 `packages/nexum-test/src/main.tsx`、其 Session 列表样式和工作台交互测试。
- 复用 `@nexum/client` 已有 `experimental.nexum.session.fork` 方法，不修改 Protocol、Server 或生成客户端。
- 不增加运行时依赖，不修改持久化模型，不改变 Session Fork 的服务端语义。
