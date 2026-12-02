# Proposal

## Why

用户需要在已有 Agent 对话的某个阶段保留当前上下文并继续探索另一条路径。当前只能创建空 Session 并重新提交 Prompt，无法保留 canonical 消息历史，也无法获得一个与源 Session 独立的新会话标识。

## What Changes

- 新增实验性的 Session Fork 接口，从已有 Session 创建独立的新 Session。
- 复制源 Session 的工作目录、Agent mode、Prompt Profile 和 canonical 消息历史。
- 为 Fork 生成新的 Session ID，并将新 Session 初始化为 `idle`。
- 不复制源 Session 的事件、执行声明、pending Permission 或 Question。
- Client 增加 `session.fork({ sessionID, name? })` 方法，并从返回 Session 快照提供新 ID。
- 增加 Core、Server、Client 测试和 Session/API 使用文档。

## Capabilities

### New Capabilities

- `headless-session-fork`: 从已有 Session 创建独立会话并复制可恢复对话上下文。

### Modified Capabilities

- `headless-session-control`: Session 生命周期增加 Fork 操作，并要求新 Session 使用独立 ID 和 `idle` 初始状态。
- `headless-session-history`: Fork 后新 Session 可以读取源 Session 的 canonical 消息历史副本，且不继承源事件流或临时交互。

## Impact

- 修改 `packages/nexum-core` 的 Session 创建/复制边界及相关测试。
- 修改 `packages/nexum-server` 的实验性路由、错误映射和 Server 测试。
- 修改 `packages/nexum-protocol` 与 `packages/nexum-client` 的公共类型和调用方法。
- 修改 `apis/nexum.md`、中英文 Session capability 与 Client module 文档。
- 文件、内存和 SQLite MessageStore 继续复用现有 `load/save` 端口，不新增持久化格式或数据库迁移。

