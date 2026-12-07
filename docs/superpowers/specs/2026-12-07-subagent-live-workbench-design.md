# 子代理实时工作台设计

## 背景

主 Agent 以消息流承载正文、思考和执行状态；子代理当前虽然收到同一类实时事件，却只显示成紧凑活动尾巴，导致两者的阅读模型不一致。本次设计将子代理窗口提升为主 Agent 风格的实时工作台，同时保持它是“有界实时摘要”而不是完整 child transcript。

## 已确认边界

- UI 使用已有 child Session SSE，不新增后端接口。
- REST 快照继续负责目录、权限和最终结果。
- 完整 child Session 通过现有 host callback 打开。
- 每个 child 继续保留最多 20 条投影活动，防止长时间运行造成内存和 DOM 无界增长。

## 交互决策

- 用户在底部时自动跟随；用户上滚查看旧活动时暂停跟随。
- 新事件到达时显示“有 N 条新活动”按钮，点击后回到底部。
- 权限请求固定出现在时间线之前，停止和打开完整会话固定在底部。
- 时间线使用模型、思考、工具、成功、失败和输出六种语义状态，避免只依赖颜色。

## 非目标

- 不将 child 完整消息历史复制到父 ChatSurface。
- 不修改 Protocol、Server、Client 或 SSE 端点。
- 不新增后台轮询，也不把所有 child 的实时流改成新的聚合通道。

## 验证

- 纯函数测试覆盖模型事件投影、重复/合并与 20 条上限。
- 源级契约测试覆盖 header、timeline、new activity affordance、permission block 和 full-session action。
- 包级测试、typecheck、根目录 check 和 build 验证整体兼容性。
