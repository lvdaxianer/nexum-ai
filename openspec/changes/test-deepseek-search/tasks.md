# Tasks

## 1. 配置边界与测试

- [x] 1.1 增加可测试的 Test Workbench Web 配置函数：`NEXUM_AI_USE` 为空时返回关闭配置，非空时注册 DeepSeek Provider 和 `env` Binding；用单元测试验证两种分支和 metadata 不含原始 Key。
- [x] 1.2 将配置接入 `src/dev.ts` 的 SQLite/Postgres Runtime 创建，并用包级类型检查验证依赖方向和启动配置类型正确。

## 2. 使用说明与集成验证

- [x] 2.1 更新 `packages/nexum-test/README.md` 和 `.env.example`，说明 `NEXUM_AI_USE` 是 DeepSeek Search API Key，并验证示例命令与实现一致。
- [x] 2.2 执行 `packages/nexum-test` 相关测试、类型检查、`bun run check` 和 OpenSpec 严格校验；配置测试与发布构建测试通过，仓库检查 16/16 包通过；全量 Test Workbench 测试的 34 个 UI smoke 因本机缺少 Playwright Chromium，25 个非 UI 测试通过。

## Workflow follow-up

- 通过代码审查和项目卫生检查后合并到 `develop`。
- 归档 `test-deepseek-search` OpenSpec 变更并验证仓库清洁。
