# Tasks

## 1. Core Contract

- [x] 1.1 在 `@nexum/core` 增加 Session Skill binding 元数据、状态类型和抽象 Store Port，并补充跨 Session 隔离、替换、删除和安全字段测试；验证 `packages/nexum-core` focused tests 与 typecheck 通过。
- [x] 1.2 扩展 Skill Invocation 的 Session Skill 输入和来源标记，保持显式 mention 元数据兼容并覆盖 Session Skill 与显式 Skill 去重；验证 invocation tests 覆盖自动恢复、不可用 Skill 和权限边界。

## 2. Persistence Adapters

- [ ] 2.1 为 Memory 和 File Persistence 实现 Session Skill binding Store，接入统一 `NexumPersistence` 组合并补重启/隔离测试；验证 `packages/nexum-persistence` 与 `packages/nexum-persistence-memory`、`packages/nexum-persistence-file` tests 通过。
- [ ] 2.2 为 SQLite Persistence 实现 Session Skill binding Store、初始化/恢复和 Session 删除清理，补独立数据库测试；验证 `packages/nexum-persistence-sqlite` tests 与 typecheck 通过。
- [ ] 2.3 为 PostgreSQL Persistence 的现有适配器边界补齐 Session Skill binding Store/schema 契约；若适配器仍处于 not-ready 骨架，至少保证组合类型和迁移文档不遗漏该 Port，并验证 package typecheck/test 不回归。

## 3. Application Runtime

- [ ] 3.1 在 Application Runtime 注入 Session Skill binding Store，提供启用、禁用、列表和 digest reconcile 服务；验证两个 Session 的绑定互不影响，重启后下一次模型请求可恢复 Skill。
- [ ] 3.2 将全局 Skill、Session Skill 和显式 Skill 合并到 Coding Loop，保持 Skill 正文不写入 canonical history，并让 Session Tool catalog 使用同一组有效 Skill；验证 Application integration tests 覆盖变更、失效和 Tool catalog。

## 4. Protocol and Controls

- [ ] 4.1 扩展 Protocol 类型和 Server 路由，提供按 Session 查询、启用、禁用 Skill 的安全 API，并复用 `skill.use` 权限边界；验证 Server API tests 覆盖成功、未知 Skill、不可用 Skill、跨 Session 和删除清理。
- [ ] 4.2 更新 Client、Chat Surface/宿主 Surface 的 Session Skill 状态展示与操作，保留全局 Skill 管理和显式 `@skill` 行为；验证 affected package tests/typechecks 与浏览器 smoke（如该 Surface 有现有测试入口）。

## 5. Documentation and Integration

- [ ] 5.1 更新中英文 Skill 能力、Persistence、Application、Server/Client 和 Session 文档，明确全局 Skill、Session Skill、抽象 Persistence Port、适配器覆盖范围及“不保存源文本/凭据”边界；验证文档链接、示例和 OpenSpec 描述一致。
- [ ] 5.2 运行 OpenSpec strict validation、受影响包 focused tests/typechecks、仓库 `bun run check`，完成计划一致性审计和代码审查；验证所有任务、验收标准和适配器实现均有证据。

## Workflow follow-up

- 每个任务通过 focused test、broader verification、review 和 per-task audit 后单独提交并合并回 `SOURCE_BRANCH`。
- 所有任务完成后执行最终审计并归档 `session-skill-scope` OpenSpec change。
