# Design

Plugin Manifest 中的 Hook 声明订阅的 Runtime 事件、协议版本和 `session` 作用域。Hook 随当前 Session 的 Plugin 激活，不跨 Session 共享；事件携带创建 Session 时传入的透明 `extensionContext` 对象，Nexum 不解析、不重写其字段。

Hook 只读观察 Runtime 事件，不参与模型决策或主执行结果。事件使用稳定 `eventID`，产品 Plugin 自行负责幂等、统计、持久化和重试。Provider 已返回的模型 usage 可作为事件数据原样透传；缺失时不由 Nexum 估算。
