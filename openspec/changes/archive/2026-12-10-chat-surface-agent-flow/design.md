# Design

设计原型：`artifacts/chat-display-redesign.html`（可交互 mockup，点击工具行/思考行展开详情）。

## 布局规范

- 工具卡：`display: grid; grid-template-columns: 1.1rem minmax(4.5rem, auto) minmax(0, 1fr) auto 0.8rem; align-items: center; column-gap: 0.55rem; padding: 0.22rem 0.7rem; line-height: 1.45`。摘要 `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`。
- 间距规范：卡片行内 padding-y 0.22rem；回合内条目 gap 0.25rem；回合之间 gap 0.8rem；抽屉内容区 gap 0.55rem。
- 对齐：所有 glyph + 文本复合行一律 `align-items: center`，不用 baseline（避免字形下沉不同导致视觉偏上）。
- 定高滚动容器内的 grid 时间线必须 `align-content: start`（grid 的 `align-content: normal` 等价 stretch，会把剩余高度摊给 auto 行）。

## 状态视觉

| 状态 | glyph | 颜色 | 卡片 |
| --- | --- | --- | --- |
| 成功 | ✓ | 绿 | 灰底 |
| 失败 | ✗ | 红 | 浅红底红边 |
| 运行中 | ◐（旋转） | 绿 | 虚线绿框浅绿底 |
| 权限 | ✚ | 琥珀 | 权限条（已允许转绿） |

## 思考动画

- 进行中：`✻` 2.4s/圈匀速旋转；秒数从 0.0s 每 100ms 累计；尾部三点 1.2s 错相位呼吸；推理摘要每约 2s 流式淡入（fadeUp）。
- 完成：移除动画类，`✻` 停转显示最终秒数，标注"已折叠"。
- 实现：Solid 组件内 `setInterval` 驱动 elapsed signal；run 结束事件一次性定格。

## 子代理内联卡

- `ChatItemKind` 已有 `subagent`，一卡一代理；child 事件只更新卡片内部，不回灌主时间线。
- 头部：`glyph | 名称 + 任务预览(截断) | 统计 | chevron` 网格；运行中头部下方一行最新活动（工具名 + 摘要 + ◐）。
- 权限置顶在卡片内（琥珀条 + 允许/拒绝），不展开即可审批；已解决收进统计。
- 展开：缩进一层（`subagentDepth` 每层 +1.2rem，视觉最多两层，更深拍平）的子时间线，复用主渲染组件。
- 完成：回执摘要常驻 + 「打开完整会话」；失败：原因摘要 + 重试/删除入口。

## 右侧抽屉生命周期（性能三原则）

1. 关闭 = 销毁：`<Show>` 条件挂载，移除 DOM 并断开 child SSE 订阅。
2. 打开 = 回放最近 5 条：transcript 最后一页页大小 5，不全量渲染。
3. 开启期间 = 增量追加：upsert 投影追加 + `<For>` 细粒度更新，高频事件按 animation frame 合并。

子代理不提供手动停止，由 Runtime 自然终态回收。

## 数据与协议

- 全部改动在展示层；事件投影（`projectSubagentEvent`、SSE 订阅、权限回复、结果 API）不变。
- 宿主回调 `onOpenSubagent` 语义不变，宿主决定抽屉呈现方式。
