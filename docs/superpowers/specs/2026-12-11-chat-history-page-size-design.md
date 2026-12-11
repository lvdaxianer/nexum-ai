# ChatSurface 消息回显分页配置设计

## 背景

ChatSurface 当前把主会话历史回显固定为每页 50 条。该值同时用于初始化、恢复、刷新和向上翻页，宿主不能针对容器尺寸或性能需求调整。目标是增加组件级 `historyPageSize` 配置，默认改为 20 条，并保持 Server/Protocol 契约不变。

## 设计

- 在 `ChatSurfaceProps` 增加可选 `historyPageSize?: number`。
- 使用默认值 20；初始化、历史刷新、事件间隙恢复和加载更早历史统一使用解析后的值。
- 继续保留子代理 transcript 每次 5 条的独立限制。
- 有效配置范围记录为 1～100，与 Server messages endpoint 的现有校验一致。
- 在 ChatSurface README 说明属性、默认值、范围、兼容写法和分页加载行为。

## 验证

- 测试默认请求分页大小为 20。
- 测试显式传入值会贯穿初始化、刷新、恢复和向上翻页。
- 测试子代理 transcript 的 5 条限制不被主会话配置影响。
- 运行 ChatSurface tests、包级 typecheck、文档校验和根目录 `bun run check`。

## 范围外

不修改 Server API 默认值、Protocol、生成 Client、全局环境变量或子代理 transcript 策略。
