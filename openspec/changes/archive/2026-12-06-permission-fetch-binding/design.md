# 设计

## 决策

在 `createChatProtocolAdapter` 创建 `PermissionPolicyClient` 时，将默认 `globalThis.fetch` 绑定到 `globalThis`；`options.fetch` 非空时继续使用宿主传入的函数。这样既满足浏览器 Web IDL 方法的 receiver 要求，也不改变宿主 fetcher 的认证、重试和 Header 合并职责。

## 数据流

权限设置打开 → `refreshPermissionMode` → `loadPermissionModeSnapshot` → `requestPolicy` → 绑定后的默认 fetch → `/api/nexum/permission/policy`。

## 失败处理

请求错误继续由现有权限策略错误路径捕获并显示在弹层中；本修复不新增重试、降级或服务端逻辑。
