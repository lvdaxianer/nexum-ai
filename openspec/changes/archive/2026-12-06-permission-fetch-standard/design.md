# Design

## Context

当前适配器通过 `Nexum.make(options)` 创建协议客户端，普通客户端请求已经使用 `options.fetch`。权限策略请求保留在适配器内部，但其底层 helper 直接调用全局 `fetch`，因此绕过了使用者提供的统一认证入口。

## Goals / Non-Goals

**Goals:**

- 在适配器创建时确定唯一的权限策略 fetcher：优先使用 `options.fetch`，否则回退到 `globalThis.fetch`。
- 将同一个 fetcher 传递给权限策略读取、删除和创建路径。
- 保持 JSON 请求头合并、响应解析、错误消息和权限模式语义不变。
- 通过真实适配器调用验证自定义 fetch 的调用次数、方法和认证 Header。

**Non-Goals:**

- 不让 Nexum 了解 Bearer Token、Spring Boot 或 Nexum Craft 的认证细节。
- 不新增认证协议，不修改 HTTP 路由、Protocol、Server 或生成客户端。
- 不改变 `ask`、`balanced`、`full` 或 `summarizePermissionRules` 的行为。

## Decisions

### 统一使用者提供的 fetcher

在 `createChatProtocolAdapter` 内将 `options.fetch ?? globalThis.fetch` 解析为局部 fetcher，并将其传递给权限策略 helper。这样产品只需配置一次标准 `NexumFetch`，适配器内部不会出现绕过标准的请求。

备选方案是为权限策略新增平台专用认证参数；该方案会让 Nexum 绑定具体认证实现，降低其他产品复用能力，因此不采用。

### 保持请求头由调用链合并

`requestPolicy` 继续先设置默认 `content-type`，再合并 `init.headers`，并把完整 RequestInit 交给 fetcher。自定义 fetch 可以在收到 RequestInit 后注入认证 Header，既不覆盖它，也不影响调用方已有 Header。

### 测试覆盖行为边界

新增适配器测试覆盖：权限模式加载使用自定义 fetch；应用模式时 GET、DELETE、POST 全部经过同一 fetch；自定义 fetch 注入的 Authorization 保留；没有自定义 fetch 时仍可通过本地 HTTP 服务使用默认 fetch。

## Risks / Trade-offs

- [调用方 fetcher 未透传认证] → 回归测试验证 fetcher 确实收到每一种权限策略请求；认证责任仍明确属于使用者提供的标准 fetcher。
- [默认 fetch 行为被改变] → 使用本地 HTTP 服务验证未传 fetch 时仍能完成权限策略读取。
- [请求头被意外覆盖] → 测试检查自定义 fetch 注入的 Authorization，并保留现有 headers 合并顺序。
