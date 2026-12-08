# Design

## 目标

让主 Agent 和 Subagent transcript 的思考正文跟随正文主体宽度，消除额外的
640px/760px 水平限制，不改变思考内容的生命周期和交互。

## 实现方案

在 `packages/nexum-chat-surface/src/styles.css` 中为主 `.nexum-chat-reasoning`
和 Subagent transcript 覆盖规则设置 `width: 100%` 与 `max-width: none`。
思考正文 `.reasoning-copy` 保持当前垂直 `max-height` 与 `overflow: auto`，
因此超长推理仍在自己的内容区域内可读、可滚动，不会把 Composer 推出视口。

不新增组件、不改变 JSX、不修改 API 或事件数据。父级 `.nexum-chat-turn-main`
和 transcript entry 继续负责实际可用宽度及窄屏收缩。

## 测试策略

CSS 回归测试读取样式源文件，断言主思考规则和 Subagent 覆盖规则都包含同宽
声明。运行 `@nexum/chat-surface` 类型检查和构建，并运行根目录 canonical
check，确认没有跨包回归。
