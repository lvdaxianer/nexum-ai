# Tasks

## 1. Protocol and request contracts

- [x] 1.1 在 `packages/nexum-protocol/src/index.ts` 定义可复用的结构化 Skill 引用，并扩展 Session Prompt 输入与 canonical 用户消息；先补充协议类型测试，运行 `cd packages/nexum-protocol && bun test` 确认新增行为在实现前失败。
- [x] 1.2 更新 `packages/nexum-surface-adapter/src/index.ts`、`packages/nexum-client/src/index.ts` 的 Prompt 请求类型和 JSON 序列化；补充 Client/Adapter 请求断言，运行 `cd packages/nexum-client && bun test` 与 `cd packages/nexum-surface-adapter && bun test` 验证 `skills` 被原样传输。

## 2. Core explicit Skill resolution

- [x] 2.1 在 `packages/nexum-core/test/skill-invocation.test.ts` 增加失败测试：文本包含 `@known-skill` 但结构化列表为空时不激活，结构化列表存在时保留 mention 范围并注入指令。
- [x] 2.2 修改 `packages/nexum-core/src/skill-invocation.ts` 和 `packages/nexum-core/src/index.ts`，让 InvocationPort 与 Coding Loop 使用结构化 Skill 列表，移除默认文本正则解析，并将 Skill 元数据保存到 canonical 用户消息；运行 `cd packages/nexum-core && bun test test/skill-invocation.test.ts test/coding-loop.test.ts` 验证通过。
- [x] 2.3 增加未知 Skill、重复 Skill、权限拒绝和取消场景的回归断言，运行 `cd packages/nexum-core && bun test` 验证既有 Skill 生命周期和工具边界没有回归。

## 3. Server and explicit activation endpoint

- [x] 3.1 在 `packages/nexum-server/src/index.ts` 的 Prompt 入站边界校验 `skills` 结构、范围和文本一致性，并向 Core 传递；先在 `packages/nexum-server/test/server.test.ts` 或对应 API 测试中添加失败请求断言，运行 `cd packages/nexum-server && bun test test/protocol-v1.test.ts` 确认失败。
- [x] 3.2 修改显式 `/skills/:id/activate` 路径直接构造结构化 Skill 引用，禁止通过拼接 `@id` 触发文本扫描；运行 `cd packages/nexum-server && bun test test/skill-api.test.ts test/protocol-v1.test.ts` 验证成功、未知 Skill 和非法范围错误。
- [x] 3.3 更新 Server/Protocol 的 README 请求示例，说明普通 `@skill` 不会隐式激活且客户端必须传结构化 Skill；运行 Markdown 内容检查和相关包测试确认文档字段与实现一致。

## 4. ChatSurface structured selection

- [x] 4.1 在 `packages/nexum-chat-surface/test` 增加纯函数或组件级失败测试：手动输入 `@skill` 发送空 `skills`，从候选项选择后发送结构化 Skill，修改或删除 token 后移除 stale record。
- [x] 4.2 修改 `packages/nexum-chat-surface/src/chat-surface.tsx`，以选中 mention 状态替代 `skillIDsFromText()`，在输入变更时重定位或删除失效记录，并向 Adapter 发送 `skills`；运行 `cd packages/nexum-chat-surface && bun test` 验证候选、发送、失败恢复和窄容器交互不回归。
- [x] 4.3 保留 `@` 候选搜索只作为候选过滤，不让它产生激活元数据；补充键盘、粘贴、重复选择和发送失败保留输入的测试，运行 `cd packages/nexum-chat-surface && bun test` 验证交互状态。

## 5. History replay and final verification

- [x] 5.1 修改历史消息映射，使用户消息只读取服务端提供的结构化 Skill 元数据，不再调用文本正则；增加刷新、分页和普通说明文字 `@skill` 的历史恢复测试，运行 ChatSurface 与 Server 相关测试验证无重复标签。
- [x] 5.2 更新 `packages/nexum-chat-surface/README.md`、`packages/nexum-surface-adapter/README.md` 和必要的协议文档，给出候选选择和自定义 Adapter 的完整示例，并验证示例字段可通过类型检查。
- [x] 5.3 执行 `openspec validate structured-skill-mentions --type change --strict`、根目录 `bun run check`、所有受影响包测试和生产构建；记录结果并确认 `@skill` 纯文本、真实选择、历史恢复和显式激活四条验收链路均通过。

## Workflow follow-up

- 完成代码审查、计划一致性审计和每个任务的独立验证后，按项目提交规范提交任务分支。
- 将任务分支合并回 `.source_branch` 指定的 `dev-v0.0.1`，确认祖先关系和集成分支验证通过。
- 归档 OpenSpec change 并验证归档后的规范内容。
