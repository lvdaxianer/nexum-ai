# Proposal

## Why

父代理目前能够收到子代理的终态结果，但缺少统一的保活、无响应接管和运行资源收尾协议。子代理在执行流中断、事件订阅失联或结果已经完成后，可能长期显示为“执行中”，也可能让父代理无限等待，无法稳定地恢复用户交互。

## What Changes

- 为父子代理增加统一的响应窗口、心跳、进度和终态事件语义。
- 父代理每 2 秒检查一次子代理事件活动，连续 10 个窗口没有有效事件时，将子代理标记为失败并接管任务。
- 子代理结果持久化完成且终态事件到达后，父代理幂等地请求关闭子代理运行实例。
- 增加 `requestId`、执行代次、尝试次数和最后活动时间等关联字段，阻止重复派发、乱序事件和迟到结果覆盖主代理结果。
- 扩展 Server/Client 控制接口，支持父代理或页面安全关闭所属子代理。
- 更新页面状态展示：等待权限、等待响应、主代理接管、失败和已关闭，并从活动列表移除已经关闭的一次性子代理。
- 保留 child Session、结果和事件历史；关闭只释放运行资源，不删除审计数据。

## Capabilities

### New Capabilities

- 无。

### Modified Capabilities

- `subagent-runtime`: 增加子代理保活、无响应接管、幂等关闭、迟到事件隔离和对应页面状态要求。

## Impact

- Protocol：新增子代理控制与活动事件及其数据结构。
- Core：扩展子代理协调器、运行 watchdog、结果收集和关闭语义。
- Application：把 Session EventHub 的事件活动观察能力接入子代理 Runtime。
- Server/Client：增加关闭接口并重新生成客户端契约。
- Chat Surface：展示协议状态、处理终态收敛和一次性子代理清理。
- Tests：补充 Core、Application、Server、Surface 单测及 `packages/nexum-test` 的真实浏览器验证。
