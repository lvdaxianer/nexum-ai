# Tasks

## 1. 修复 Registry summary 数据流

- [x] 1.1 在 application Registry 测试中先覆盖 `list()`、`get()`、无声明兼容和 defensive copy，确认当前实现失败
- [x] 1.2 在 `copySummary` 中复制 `providerID` 与 `names`，并运行 application Registry 测试确认通过
- [x] 1.3 增加真实 Registry summary 驱动 `resolveCatalog` 的 workflow Provider 回归测试

## 2. 完成全量验证与发布准备

- [x] 2.1 新增 `0.1.0-beta.2` 发布说明，并通过发布准备命令显式传入修复版本
- [x] 2.2 运行受影响 package 测试、类型检查、根目录 `bun run check` 和 OpenSpec 严格校验
- [x] 2.3 构建、打包并验证所有公开入口及 tarball 中的 `toolDeclarations` 行为，记录校验信息和人工发布命令
