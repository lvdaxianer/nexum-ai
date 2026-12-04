# 全局提示词与会话提示词设计

## 目标

Nexum 保留现有全局默认角色提示词，并为每个 Session 增加一个独立的会话提示词。最终模型上下文使用两层提示词：

```text
全局角色提示词 → 会话提示词 → 当前任务与临时运行上下文
```

会话提示词只追加，不覆盖全局提示词。

## 现有能力复用

当前 Runtime 已经通过 `NexumRolePromptStore` 持久化全局默认角色提示词，并在每次模型请求中以临时 system message 注入。本次直接复用该能力，不新增第二个全局提示词 Store。

## 数据与 API

Session 增加可选字段 `sessionPrompt?: string`。创建接口可以接收该字段，现有 Session 更新接口支持更新或清空它；列表、查询和 Fork 返回或复制该字段。空字符串和 `null` 表示清空，提示词最大长度为 32,000 字符。

现有内部 `promptProfile.systemPrompt` 仍然不对外暴露。全局角色提示词继续由现有 `/api/nexum/role-prompt` 接口管理。

## 运行时行为

Coding Loop 在一次执行开始时读取 Session 快照，并在模型请求中分别注入：

```ts
{ role: "system", content: globalPrompt, sourceID: "runtime:default-role" }
{ role: "system", content: sessionPrompt, sourceID: "session:prompt" }
```

没有会话提示词时不生成空 system message。两层提示词都不写入 canonical 消息历史，也不参与用户可见历史恢复。运行中更新只影响下一次执行，当前执行保持原快照。

Fork 复制 `sessionPrompt`，但不复制全局提示词快照、运行状态、事件或交互记录；Fork 后使用最新的全局提示词。

## 验证

- Core：两层提示词的注入顺序、空值处理、运行快照和历史隔离。
- Session/持久化：创建、更新、清空、旧记录兼容、文件/内存/SQLite 恢复。
- Server/Client：创建、更新、Fork、参数错误和公开响应。
- API 文档：更新 `apis/nexum.md` 中 Nexum 模块的 Session 契约。
