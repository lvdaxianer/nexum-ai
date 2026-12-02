# Tasks

## 1. 协议与 Client 契约

- [x] 1.1 在 `packages/nexum-protocol/src/index.ts` 增加 Fork 请求类型，并在 `packages/nexum-client/src/index.ts` 暴露 `session.fork({ sessionID, name? })`；先在 `packages/nexum-client/test/client.test.ts` 写失败测试，验证 POST 路径、可选名称请求体、JSON envelope 和返回 Session，再运行该测试确认 RED，完成后运行同一测试确认 GREEN。

## 2. Server Fork 编排

- [x] 2.1 在 `packages/nexum-server/test/server.test.ts` 或现有最接近的 Session API 测试中增加失败测试，覆盖成功复制元数据和 canonical 历史、默认/自定义名称、源 Session 不存在、非法名称，以及历史保存失败后的补偿清理；运行目标测试确认 RED。
- [x] 2.2 在 `packages/nexum-server/src/index.ts` 增加实验性 Fork 路由和 handler，复用 Session Service 创建新 ID，复制消息历史，隔离事件/执行/交互状态，并将已知异常映射为稳定错误；运行 Server Session 测试确认 GREEN。
- [x] 2.3 为 File/Memory/SQLite 组合运行相关 Server 测试和 `bun typecheck`，验证新接口不改变既有 Session 创建、历史读取、删除和运行控制行为。

## 3. 文档与交付验证

- [x] 3.1 更新 `apis/nexum.md`，补充 Fork 路由的用途、路径参数、请求体、响应、错误、幂等语义和可运行 curl 示例，并同步更新中英文 `docs/capabilities/session.md` 与 `docs/modules/nexum-client.md`；使用搜索核对所有公共方法列表和端点索引均包含 Fork。
- [ ] 3.2 运行 `openspec validate --change session-fork --strict`、受影响包测试、受影响包 typecheck 和根目录 `bun run check`，记录结果并修复失败项。
- [ ] 3.3 完成 code-review-spec、backend reliability、REST API 文档和 plan-implementation consistency 审查；确认 OpenSpec tasks 全部完成后，再执行最终验证并归档 change。

## Workflow follow-up

- 通过项目要求的审查、验证和提交门禁后，归档 `session-fork` OpenSpec change。

