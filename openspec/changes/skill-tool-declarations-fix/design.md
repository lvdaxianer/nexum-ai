# Design

## Context

本次回归发生在 `packages/nexum-application/src/skill-registry.ts` 的 `copySummary` 显式字段投影：本地来源已经把 Tool 声明放入 candidate，但 summary 构造没有继续传递。`list()` 和 `get()` 共用该函数，随后 Session activation 与 catalog resolution 只能看到空声明。

## Decisions

### 1. 在唯一 summary 投影边界修复

在 `copySummary` 中保留可选字段，并对每个声明创建 `{ providerID, names: [...names] }`。不直接展开 candidate，避免把 `address`、`read` 等内部能力泄漏到公开 summary；不修改生成 bundle。

### 2. 用真实 Registry 测试数据流

在 application Registry 测试中使用可替换的真实 `NexumSkillSource`，分别验证 `list()`、`get()`、声明缺失和 defensive copy。再用真实 Registry summary 驱动 `createNexumSessionToolRuntime.resolveCatalog`，确认 workflow Provider 被调用并生成 Tool definition。

### 3. 通过正式 release builder 验证重复入口

使用 `bun run build:packages` 重新从源码生成 application、root index、server 等公开入口，搜索构建结果中的 Tool declaration 投影和运行时回归行为。版本通过 `NEXUM_RELEASE_VERSION=0.1.0-beta.2` 传入，不手改 bundle。

## Risks

- 没有声明的旧 Skill 必须继续返回合法 summary，因此字段保持可选。
- 只复制 Provider ID 和 names，避免改变现有摘要的安全边界。
- 发布流程只准备 tarball，不代替人工执行 `npm publish`。
