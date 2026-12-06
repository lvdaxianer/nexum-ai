# 修复浏览器权限策略请求的 fetch 绑定

权限设置弹层在浏览器中加载策略时抛出 `Failed to execute 'fetch' on 'Window': Illegal invocation`，导致用户无法读取或切换权限模式。

本变更只修复 Surface Adapter 默认浏览器 fetch 的调用绑定，并增加回归测试，确保自定义 fetch 注入和权限策略请求协议保持不变。
