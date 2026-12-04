# Tasks

## 1. Session 契约与领域行为

- [x] 1.1 在 Protocol 与 Core 中增加可选 `sessionPrompt` 字段，扩展 Session 创建/更新输入，并为创建、更新、清空和非法输入补充先失败的领域测试；验证 `packages/nexum-core` 与 `packages/nexum-protocol` 的聚焦测试先红后绿。
- [x] 1.2 更新 Session Service 的创建、读取、更新和 Fork 数据流，保证空白提示词按未设置处理、更新不改变其他 Session；验证 Session Service 测试覆盖持久化快照和 Fork 复制语义。

## 2. 持久化兼容

- [x] 2.1 让内存、文件和 SQLite Session Store 保存并恢复 `sessionPrompt`，兼容缺少该字段的旧记录；验证三种适配器的恢复、清空和旧数据兼容测试通过。

## 3. 模型上下文注入

- [x] 3.1 在 Coding Loop 中按全局角色提示词、Session 提示词的顺序注入临时 system context，并保持运行开始时的 Session 快照；验证新建、继续、恢复、压缩和运行中更新场景的 Core 测试通过，且 canonical history 不含提示词。

## 4. HTTP、Client 与 API 文档

- [x] 4.1 扩展 Session 创建、更新、列表和 Fork 的 Server 契约与 caller-safe 校验，更新 Client 类型和方法；验证 Server/Client 聚焦测试覆盖成功、清空、非法输入、Fork 复制和错误响应。
- [x] 4.2 更新 `apis/nexum.md` 及对应中文文档，补齐受影响 Controller/route 的请求体、响应、错误、示例和字段约束；验证文档检查与 API 测试一致。

## 5. 集成验证

- [ ] 5.1 运行受影响包的测试、`bun run check` 和必要的 `typecheck:tsc`，完成 OpenSpec、API 文档、代码审查和最终端到端验收；验证所有计划任务、验收标准和兼容性证据齐全。

## Workflow follow-up

- 完成每个任务的 RED、GREEN、领域审查、per-task audit 和 Conventional Commit 后合并回 `dev-v0.0.1`。
- 所有任务完成后归档 `session-prompt-layers` OpenSpec change，并复核集成分支状态。
