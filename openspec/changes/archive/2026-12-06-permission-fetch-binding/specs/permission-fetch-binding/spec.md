# 权限策略请求绑定

## ADDED Requirements

### Requirement: 默认浏览器 fetch SHALL 保持 Window receiver

权限策略客户端在未注入自定义 fetch 时，SHALL 以浏览器允许的 `Window` receiver 发起 GET、POST 和 DELETE 请求。

#### Scenario: 浏览器打开权限设置

- **WHEN** 用户打开权限设置弹层且宿主未提供 `fetch`
- **THEN** 权限策略 GET 请求成功执行，不抛出 `Window.fetch` 的 `Illegal invocation`

#### Scenario: 浏览器更新权限模式

- **WHEN** 用户选择新的权限模式且宿主未提供 `fetch`
- **THEN** 权限策略的删除和创建请求成功执行，并保持现有权限模式结果

### Requirement: 自定义 fetch 行为 SHALL 保持兼容

适配器 SHALL 继续使用宿主通过 `options.fetch` 注入的 fetcher，并将权限策略请求的请求选项传递给它。

#### Scenario: 宿主注入认证 fetch

- **WHEN** 宿主提供自定义 fetcher
- **THEN** 权限策略请求继续由该 fetcher 发出，且现有认证 Header 与请求 Header 合并行为不变
