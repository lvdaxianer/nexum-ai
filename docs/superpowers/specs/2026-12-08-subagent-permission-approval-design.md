# 子代理权限审批按钮修复设计

## 问题

子代理详情抽屉能够显示 `permission.requested` 过程记录，但当前运行页面没有可见的审批操作，导致 child Session 停在“等待处理”。代码已有 parent-child scoped reply API，本次只修复 ChatSurface 的状态同步和展示闭环。

## 方案

使用“初始 pending 查询 + parent/child 实时事件”的统一权限状态源。打开抽屉时查询当前 child 的 pending 权限；收到请求事件时插入请求，收到 resolved 事件或成功提交决策后移除请求。抽屉为每个请求提供「允许一次 / 始终允许 / 拒绝」，提交期间禁用重复点击，失败保留请求并提示错误。

## 边界

不修改 Core、Protocol、Server 或权限默认策略，不通过全局“完全访问”绕过单次审批。只变更 ChatSurface 的渲染、状态协调和测试。

## 验收

- 既有 pending 请求打开详情后能看到三种按钮。
- 新的 parent 或 child permission 事件到达时无需刷新即可看到按钮。
- 三种决策都提交准确的 request ID 和 decision。
- 请求失败不被误删，按钮可重试。
