# Proposal

## Why

Skill 来源扫描得到的 `toolDeclarations` 在 Registry 生成安全 summary 时被遗漏，导致真实 Registry 的 `list()` 和 `get()` 返回不完整数据。Skill activation 因此提交空声明，workflow catalog 无法加载 Provider，最终所有 workflow tools 都不可用。

## What Changes

- 修复 Skill summary 构造逻辑，保留 `providerID` 和 `names`，并复制数组避免内部状态泄漏。
- 增加真实 Registry 的 `list()`、`get()` 回归覆盖，以及无声明 Skill 的兼容性覆盖。
- 增加从 Registry summary 到 `resolveCatalog` Provider 的端到端回归覆盖。
- 通过源码构建所有公开入口，验证 application、root index、server 等 bundle 都包含修复后的逻辑。
- 将发布版本提升为 `0.1.0-beta.2`，并在发布说明中说明“修复 skill summary 丢失 toolDeclarations，导致 workflow tools 无法注册的问题。”

## Capabilities

### New Capabilities

- `skill-tool-summary-integrity`: 确保 Skill summary 在 Registry、activation 和 workflow catalog 之间完整传递 Tool Provider 声明。

### Modified Capabilities

- `headless-skill-registry`: summary 必须保留已解析的 Session Tool 声明。
- `session-tool-runtime`: catalog 必须能够从 Registry summary 解析 workflow Tool Provider。

## Impact

- 影响 `packages/nexum-application/src/skill-registry.ts` 及其 Registry、Runtime 测试。
- 影响公开构建产物 `application.js`、`index.js`、`server.js` 等由源码生成的 bundle。
- 影响 Nexum 发布准备脚本的修复版本和发布说明；不修改已发布 tarball，不直接编辑生成 bundle。
