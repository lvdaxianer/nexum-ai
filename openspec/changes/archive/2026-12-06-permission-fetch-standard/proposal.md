# Proposal

## Why

ChatSurface 的权限策略请求绕过了适配器配置的 `NexumFetch`，直接调用全局 `fetch`，导致需要宿主认证的产品丢失请求认证信息。Nexum 需要明确并执行“所有协议请求统一经过使用者提供的标准 fetcher”的行为约束，避免每个产品为权限策略单独适配。

## What Changes

- 让 ChatSurface 权限策略的读取、删除和创建请求统一使用适配器配置的 `fetch`。
- 未提供自定义 fetch 时继续使用全局 fetch，保持本地和无认证产品的默认行为。
- 保留请求头合并、权限模式推导和现有错误消息语义。
- 增加回归测试，验证自定义认证 fetch 覆盖权限策略的 GET、DELETE、POST 请求。

## Capabilities

### New Capabilities

### Modified Capabilities

- `chat-surface`: ChatSurface 的全部协议请求，包括权限策略请求，必须遵守统一的使用者传入 fetcher 入口。

## Impact

- 修改 `packages/nexum-surface-adapter/src/index.ts` 的内部请求透传。
- 增加 `packages/nexum-surface-adapter/test/` 的适配器回归测试。
- 不修改 Nexum Craft、Spring Boot Bridge、HTTP 路由或权限模式语义。
