# 权限策略默认 fetch 绑定修复设计

## 背景

ChatSurface 的权限设置会通过 Surface Adapter 读取和更新权限策略。适配器把浏览器的 `globalThis.fetch` 保存为对象字段后，再以 `policyClient.fetcher(...)` 调用，浏览器会把错误的对象作为 `this`，触发 `Window.fetch` 的 `Illegal invocation`。

## 目标

- 默认权限策略请求在浏览器中可以正常执行。
- 宿主显式注入的 `fetch` 仍按原有方式调用，并保留认证 Header 等请求选项。
- 保留现有权限模式 UI 的加载、保存和错误反馈行为。

## 方案

在创建权限策略客户端时，仅对默认的浏览器 `fetch` 做 `globalThis` 绑定；显式传入的宿主 fetcher 原样保留。权限策略请求路径继续统一经过 `requestPolicy`，不扩展 API 或改变请求协议。

## 测试与验证

- 在 adapter 单元测试中用需要正确 `this` 的浏览器 fetch 形状覆盖默认 fetch fallback，并先验证旧实现失败、修复后通过。
- 运行 `packages/nexum-surface-adapter` focused tests。
- 运行已有的 `packages/nexum-test` 权限模式 UI smoke 用例；若浏览器运行时不可用，保留明确的环境证据并使用可执行的替代验证。
- 运行根目录 `bun run check`，并审查任务 diff。

## 非目标

- 不改权限策略 API、权限模式语义、服务器端权限 Broker 或 UI 文案。
- 不清理当前工作区已有的无关文档和构建改动。
