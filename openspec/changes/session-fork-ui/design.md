# Design

## Context

当前工作台在 `packages/nexum-test/src/main.tsx` 中维护 Session 列表、当前选择和状态增量合并；`@nexum/client` 已暴露 `experimental.nexum.session.fork`，服务端也已保证 Fork 的新身份、历史副本和运行态隔离。现有 Session 卡片是一个整体 `<button>`，卡片级操作需要避免嵌套交互控件导致点击事件和键盘语义冲突。

## Goals / Non-Goals

**Goals:**

- 为每张 Session 卡片提供可访问的 `⋯` 操作入口和“Fork 会话”菜单项。
- 复用现有客户端 Fork 方法，成功后使用稳定 ID 增量更新列表并选中新 Session。
- 对单个卡片提供 pending 状态，阻止重复请求；失败后保留原状态并允许重试。
- 保持卡片主体的切换行为、全局会话编辑抽屉和已有删除确认逻辑不变。

**Non-Goals:**

- 不修改 Protocol、Server、持久化或生成客户端代码。
- 不在 Fork 前增加名称输入、确认弹窗或复制运行事件的选项。
- 不重构现有 Session 列表状态管理或拆分 `main.tsx`。

## Decisions

### 1. 每张卡片使用 Kobalte Menu，而不是复用全局操作抽屉

现有 `@kobalte/core` 已作为工作台 UI 依赖，且项目已用它实现确认对话框。使用 Menu 的触发器、内容、Item 和键盘焦点管理，可以让每个 Session 的操作上下文绑定到稳定 ID，并避免把 Fork 误作用到当前选中的 Session。直接复用当前全局抽屉会让用户先切换 Session，无法满足列表中对任意卡片操作的目标。

备选方案是原生 `<select>` 或手写绝对定位菜单；前者不适合动作项，后者需要自行处理 Escape、焦点和点击外部关闭，因此不采用。

### 2. Fork handler 接收稳定 Session ID，成功后增量追加返回快照

卡片组件只把 `session.id` 传给 handler，不传整个实体对象。Fork 返回的是全新的稳定 ID，handler 只将该快照追加到当前列表，再设置当前 Session、目录和 `sessionStorage`。这样不会替换其他卡片在请求期间收到的状态更新，也与现有 Session 选择逻辑一致。

### 3. pending 状态按 Session ID 维护

使用单个 `forkingSessionID` 信号表示正在 Fork 的卡片。该卡片的菜单项在请求未结束时显示“Fork 中…”并禁用；其他卡片仍可操作。请求失败时清空该信号、保留列表和当前选择，并将 caller-safe 消息写入工作台 notice。

### 4. 新 Session 自动选中且不额外请求名称

调用 `session.fork({ sessionID })` 时省略名称，让服务端沿用已定义的默认命名 `原会话名 (Fork)`。响应本身就是完整 Session 快照，页面直接选中该快照，避免再发列表刷新请求或依赖名称拼接规则。

## Risks / Trade-offs

- [风险] 卡片主体当前是按钮，新增菜单触发器可能形成嵌套按钮。→ 将卡片主体改为非按钮的可聚焦 `div`/`article`，保留 `role="button"`、键盘 Enter/Space 和 `aria-pressed`，菜单触发器成为独立按钮；补充键盘与点击冒泡测试。
- [风险] Fork 请求成功后切换会话需要读取状态或事件流。→ 使用 Fork 返回的完整快照更新选择状态；ChatSurface 已按 Session ID 负责历史和事件恢复，失败时不改变原选择。
- [风险] 菜单触发器在窄侧栏中遮挡名称或状态徽章。→ 固定触发器宽度并让名称区域保持 ellipsis，菜单内容通过 Portal 渲染，不改变卡片高度。

## Migration Plan

部署工作台前端后即可使用；无数据库迁移和兼容开关。回滚时移除卡片菜单和 handler 即可，服务端已有 Fork API 不受影响。
