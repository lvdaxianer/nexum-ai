# Session 名称同步实现审计

日期：2026-12-02

## 结论

GREEN。首条用户 Prompt 的自动命名、名称持久化、SSE 通知和 ChatSurface
宿主同步已形成完整闭环。显式名称、手工改名和后续 Prompt 不会被自动命名覆盖。

## 审计范围

- Protocol：`session.name.updated` 事件和 `{ name, updatedAt }` 数据契约。
- Core：名称来源、按 Session 串行的原子 `updateGeneratedName`。
- Application：复用当前 `ModelPort` 的一次性标题生成、输出清洗和超时取消。
- Server：首条 Prompt admission 后的 best-effort 异步任务、持久化后有序事件发布、失败降级和手工改名竞争。
- ChatSurface：事件不进入聊天投影，宿主回调和 Web Component 事件按 Session ID 增量同步。

## 可靠性与日志检查

- 重复 Prompt 通过 canonical 用户消息检查和 Core 名称来源保护，不重复生成。
- 生成结果持久化成功后才发布 `session.name.updated`；更新和手工改名共享 Session 串行队列。
- 标题模型失败、超长、空输出和超时不影响主 Prompt accepted 结果。
- 异步失败使用结构化 ERROR，保留 trace context 和完整错误堆栈，不记录用户 Prompt 或模型原文。
- 名称事件复用 Session sequence，可通过现有 SSE 游标回放和断线恢复。

## 前端交互检查

- 名称更新按稳定 Session ID 合并，不重建列表或 ChatSurface。
- 当前输入、焦点和消息投影不被名称事件清空。
- ChatSurface 不把控制事件显示为聊天消息；Web Component 通过 typed detail 转发给宿主。

## 验证证据

- Protocol/Core/Application/Server/ChatSurface/Client 全量测试通过。
- `packages/nexum-test`、受影响包和根目录类型检查通过。
- `bun run check` 通过，14 个包 typecheck 全部成功。
- `bun run build:packages` 通过。
- `openspec validate session-name-sync --strict` 通过。
- 仓库实际使用 `packages/nexum-client`，不存在 `packages/client`，且无 `generate` 脚本；未直接编辑生成文件。
