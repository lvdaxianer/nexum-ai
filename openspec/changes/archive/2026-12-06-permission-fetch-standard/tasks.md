# Tasks

## 1. 统一权限策略请求入口

- [x] 1.1 在 `createChatProtocolAdapter` 中解析标准 fetcher，并将其透传至权限策略加载、应用、删除和创建路径；保持默认全局 fetch、请求头合并和错误处理兼容。验证：新增回归测试覆盖自定义 fetch 的 GET、DELETE、POST 认证 Header。
- [x] 1.2 增加默认 fetch 回归测试，验证未配置自定义 fetch 时权限策略读取仍可通过本地 HTTP 服务完成。验证：`bun test packages/nexum-surface-adapter/test`。

## 2. 集成验证

- [x] 2.1 运行适配器类型检查、包构建和 Nexum 发布校验，确认没有生成文件或依赖边界变化；若发布校验命中当前 HEAD 已存在的产物卫生问题，记录基线失败且确认本次 diff 未新增失败。验证：`bun run --cwd packages/nexum-surface-adapter typecheck`、`bun run build:packages`、`bun run verify:nexum`。
