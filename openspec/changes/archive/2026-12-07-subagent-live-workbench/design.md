# Design

## 目标

把子代理区域从“最近活动摘要”调整为“主 Agent 风格的实时工作台”：用户一眼能看到当前 child 在做什么、是否等待权限、是否仍在运行，并能在实时输出到达时选择跟随或停留在旧内容上。

## 方案

### 数据流

- 继续使用现有 `listSubagents`、`getSubagentResult` 和权限 API 提供目录快照、终态结果与可操作权限。
- 继续使用 `subscribeEvents({ sessionID: childSessionID })` 接收 child Session SSE；不新增接口、不改变事件游标。
- 扩展 `projectSubagentActivityEntry` 对 `model.attempt` 和 `model.retry` 建立模型执行条目，保留思考、工具、权限和文本条目。
- 每个 child 继续只保留最近 20 个投影条目，文本连续事件合并，避免渲染无限增长。

### 视觉结构

宽屏抽屉和窄屏 inline panel 共用同一套结构：

1. Header：状态点、`LIVE ACTIVITY` 标识、子代理名称、任务预览、状态和耗时、关闭按钮。
2. Permission block：有待处理权限时置顶，保持主 Agent 同样的操作优先级。
3. Timeline：以主 Agent 的执行条目为参考，模型/思考/工具/输出使用不同语义色和轻量背景，时间戳右对齐。
4. New activity affordance：用户离开底部后显示悬浮提示，点击回到底部。
5. Footer：停止运行与打开完整会话，操作顺序和危险色保持现有约定。

### 滚动交互

- 初次打开和用户位于底部时自动跟随新事件。
- 用户主动向上滚动后不再强制滚动；新增条目累积为数量提示。
- 用户点击提示或回到底部后恢复跟随，并清空提示计数。
- 组件卸载时清理滚动批处理；`prefers-reduced-motion` 继续由现有全局规则控制。

### 可访问性与响应式

- 抽屉保留 `role="dialog"` 和可读 `aria-label`；新活动按钮使用明确的 `aria-label`。
- 状态不能只靠颜色表达，条目仍保留标题、状态文本和时间。
- 触控按钮保持现有最小尺寸；窄屏不引入横向滚动。
- 实时正文保持紧凑但可读，完整内容通过完整会话入口查看。

## 非目标

- 不将 child 完整消息历史复制到父 ChatSurface。
- 不修改 Protocol、Server、Client 或 SSE 端点。
- 不新增后台轮询，也不把所有 child 的实时流改成新的聚合通道。

## 验证

- 纯函数测试覆盖模型事件投影、重复/合并与 20 条上限。
- 源级契约测试覆盖 header、timeline、new activity affordance、permission block 和 full-session action。
- 包级测试、typecheck、根目录 check 和 build 验证整体兼容性。
