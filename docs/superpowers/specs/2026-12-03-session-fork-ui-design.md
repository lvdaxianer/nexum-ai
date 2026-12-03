# Session 卡片 Fork 入口设计

## 背景

工作台已经具备 Session Fork 的服务端和客户端能力，但左侧 Session 列表没有面向用户的入口。本次只补齐列表卡片交互，不改协议或运行时。

## 设计

每个 Session 卡片右侧提供 `⋯` 菜单，菜单中放置“Fork 会话”。卡片主体继续负责选中 Session，菜单触发器使用独立按钮，避免卡片主体点击和菜单点击互相触发。菜单使用现有 Kobalte 依赖提供的 Menu primitive，保留焦点、Escape 和点击外部关闭语义。

点击 Fork 后，页面调用 `client.experimental.nexum.session.fork({ sessionID })`，省略名称以使用服务端默认名称 `原会话名 (Fork)`。请求期间只禁用当前卡片的 Fork 项并显示“Fork 中…”。成功后把返回快照按新 ID 增量追加到列表，更新当前 Session、目录和 `sessionStorage`，由现有 ChatSurface 重新加载新会话历史。失败则不改变原列表和当前选择，在工作台 notice 中显示错误，并恢复可重试状态。

## 验收标准

- 任意 Session 卡片的菜单都能触发 Fork，不会误操作当前选中的其他 Session。
- 成功后新增 Session 使用服务端返回的 ID 和名称，并自动成为当前会话。
- 重复点击不会产生第二个 Fork 请求；失败后可重试。
- 卡片主体点击、键盘 Enter/Space、菜单 Escape 和点击外部关闭行为可用。
- `packages/nexum-test` 的聚焦测试、类型检查、构建和根目录 `bun run check` 通过。
