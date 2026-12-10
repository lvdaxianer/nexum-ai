# Proposal

## Why

chat-surface 的会话时间线目前是平铺圆点列表：工具结果以冗长 call_id 开头、状态不突出、失败项视觉权重不足，"已思考 N 秒"作为独立行打断阅读流。子代理已有完整的实时数据（catalog/activity/permission/receipt），但主时间线缺少内联呈现，用户难以感知"Agent 正在干活"。需要把会话时间线升级为回合分组、状态层级清晰的 Agent 会话流。

## What Changes

- 时间线按 runID 分组为回合：回合头显示名称与实时统计（tools / failed / granted），条目在回合容器内紧凑排列。
- 工具调用渲染为 5 列固定网格卡片（glyph | 工具名 | 摘要 | meta | chevron），状态字符 ✓ / ✗ / ◐（运行中转圈），摘要等宽字体单行截断，点击展开输出详情；失败卡片浅红底。
- 思考行渲染为 `✻ Thinking for Ns`：进行中 ✻ 匀速旋转、秒数实时累计、尾部呼吸点、推理摘要流式淡入；完成后停转定格，默认折叠可展开。
- 权限请求渲染为琥珀/绿色提示条，会话级权限显示结果状态。
- 子代理以内联卡片呈现（一卡一代理）：头部恒显状态/名称/任务/统计，运行中显示最新一条实时活动；权限请求置顶在卡片内可直接审批；展开为缩进一层的子时间线（复用同一套渲染）；完成显示回执摘要，失败显示原因。
- 「打开完整会话」在右侧抽屉展示 child Session 时间线：不跳转路由，关闭即销毁 DOM 并释放 SSE 订阅，打开只回放最近 5 条，开启期间增量追加（animation frame 合并）。子代理不提供手动停止。
- 全部复合行使用 `align-items: center` 垂直居中；定高滚动容器内的时间线显式 `align-content: start`，防止 grid 默认 stretch 撑高行。

## Capabilities

### Modified Capabilities

- `chat-surface`: 时间线渲染、思考动画、子代理内联卡片与右侧抽屉的视觉层级、事件摘要和滚动交互发生变化。

## Impact

- 修改 `packages/nexum-chat-surface/src/chat-surface.tsx`（渲染分支与子代理窗口）。
- 修改 `packages/nexum-chat-surface/src/styles.css`（新布局、动画与状态样式）。
- 修改 `packages/nexum-chat-surface/src/i18n.ts`（新增回合统计、实时活动、思考动画相关文案）。
- 增加投影与源级契约测试；不修改 Protocol、Server、Client API 与 REST/SSE 传输。
