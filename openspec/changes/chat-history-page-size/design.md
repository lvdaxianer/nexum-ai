# Design

## Context

当前 ChatSurface 在组件内部使用固定的 `historyPageSize = 50`，初始化、历史刷新、事件间隙恢复和滚动加载更早历史都复用这个值。Server 的 messages endpoint 仍有自己的 50 条默认值和 1～100 条限制；本变更只调整 ChatSurface 发出的显式分页参数，不改变服务端或 Protocol 契约。

## Goals / Non-Goals

**Goals:**

- 为宿主提供一个清晰的 `historyPageSize` 组件属性。
- 默认每页加载 20 条主 Session 历史消息。
- 保证初始化、刷新、恢复和向上翻页使用同一个配置值。
- 让 README 能够指导宿主正确配置并理解分页行为。

**Non-Goals:**

- 不修改 Server messages API 的默认值、上限或响应结构。
- 不修改 Protocol、Client 生成代码或子代理 transcript 的固定 5 条回放策略。
- 不新增全局环境变量或应用级配置中心。

## Decisions

### 使用 ChatSurface 属性而不是全局配置

新增可选 `historyPageSize?: number`，默认值为 20。组件属性与现有 `sessionID`、`theme` 等宿主控制项保持一致，能够让不同宿主或不同实例独立选择分页大小。全局配置和 Adapter 内部决定分页大小会降低调用点可见性，并可能让首次加载、恢复和翻页出现不同步。

### 统一复用一个页面大小

初始化、子代理结算后的历史刷新、事件间隙恢复以及滚动到顶部加载更早历史都使用同一解析后的页面大小。这样不会因为不同生命周期路径使用不同值而产生回显数量跳变。子代理 transcript 继续使用现有 5 条限制，因为它是独立的抽屉性能边界。

### 保留服务端校验边界

README 将 `historyPageSize` 的有效范围记录为 1～100，与现有 Server endpoint 的限制一致。组件不复制服务端分页逻辑，也不改写 `before`、`snapshot` 或 `hasMore` 的处理；服务端仍是最终边界校验者。

## Risks / Trade-offs

- [Risk] 默认值从 50 降为 20 后，首次回显可能需要用户向上滚动更多次才能看到很早的历史 → [Mitigation] 保留现有 `hasMore` 和顶部自动加载机制，并在 README 说明可通过属性调大。
- [Risk] 宿主传入超过服务端上限的值会得到请求错误 → [Mitigation] 文档明确 1～100 范围，测试覆盖合法值；不改变 Server 的统一错误校验。
- [Risk] 只修改主 Session 分页而误改子代理 transcript → [Mitigation] 保持 `subagentTranscriptPageSize = 5` 独立，加入回归检查。

## Migration Plan

现有宿主无需修改即可使用默认 20 条。需要保持原来 50 条行为的宿主可传入 `historyPageSize={50}`。发布前运行 ChatSurface focused tests、包级 typecheck、相关 README 文档校验和根目录 `bun run check`。

## Open Questions

无。
