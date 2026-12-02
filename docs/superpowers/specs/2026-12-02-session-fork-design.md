# Session Fork 设计

## 背景

当前 Nexum Session 可以创建、恢复和删除，但不能从已有对话生成一个带独立 ID 的新会话。调用方只能重新创建 Session 并重新提交 prompt，无法保留已有上下文。

## 目标

新增完整 Fork 能力：从已有 Session 创建一个独立的新 Session，并返回新 Session 快照，其中 `id` 是新的会话 ID。

## 非目标

- 不复制源 Session 的事件历史、执行声明或运行中的执行状态。
- 不复制 pending Permission、Question 或其他交互请求。
- 不复制 Session 外部的权限策略、Memory、MCP 配置或全局模型配置。
- 不引入幂等键或跨进程分布式锁；当前 Runtime 的本地 Session 操作串行语义保持不变。

## 公共契约

新增实验性接口：

```http
POST /api/experimental/nexum/session/{sessionID}/fork
Content-Type: application/json
```

请求体可选：

```json
{
  "name": "可选的新 Session 名称"
}
```

未提供 `name` 时，服务端使用源名称加 ` (Fork)` 作为新名称。成功响应复用 `NexumSession`，调用方从 `data.id` 获取新 Session ID。

错误契约：

- `400 NEXUM_INVALID_REQUEST`：请求体不是对象，或 `name` 不是字符串。
- `404 NEXUM_SESSION_NOT_FOUND`：源 Session 不存在。
- `500 NEXUM_SESSION_FORK_FAILED`：复制元数据或消息历史失败。

Client 暴露：

```ts
client.experimental.nexum.session.fork({ sessionID, name? })
```

## 复制语义

Fork 读取源 Session 的当前快照，然后创建新 Session：

| 内容 | 行为 |
| --- | --- |
| `directory` | 复制 |
| `mode` | 复制 |
| `promptProfile` | 复制 |
| canonical 消息历史 | 深复制并保存到新 Session ID |
| Session ID | 重新生成 |
| 状态 | 固定为 `idle` |
| 时间字段 | 使用新 Session 的创建时间 |
| 事件历史 | 不复制，新 Session 从空事件流开始 |
| execution / interaction | 不复制 |

源 Session 即使正在运行也允许 Fork；Fork 使用消息 Store 读取到的已持久化历史，不接管源执行。新 Session 可立即独立接收 prompt。

## 架构与一致性

Fork 编排放在 Server handler，因为 Session 元数据和消息历史属于两个独立端口。流程为：

1. 从 `sessionService.get` 获取源 Session；不存在时返回 404。
2. 从 `messageStore.load` 读取源历史。
3. 使用源目录、mode、prompt profile 和请求名称调用 `sessionService.create`。
4. 将源历史保存到新 Session ID。
5. 返回新 Session。

如果消息写入失败，删除已创建的新 Session，避免留下没有完整历史的孤立 Session；清理失败不覆盖原始失败，仍返回 caller-safe 的 500 错误。源 Session 的数据不会被修改。

该接口不保证重复请求返回同一个 ID；每次成功调用都创建独立 Session。客户端可以根据返回快照调用 `list/state/messages/events`，并使用新 ID 继续工作。

## 测试与文档

- Core 测试验证新 Session 的元数据与状态语义。
- Server 测试验证成功 Fork、历史复制、源会话不存在、名称校验和消息复制失败清理。
- Client 测试验证方法、路径、请求体和返回 envelope。
- Session capability、Client module 和 `apis/nexum.md` 增加接口说明、错误契约和 curl 示例。

