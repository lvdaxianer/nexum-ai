# Plugin Hook 扩展协议

将 Plugin 的 `hook` 从 Manifest 中的声明类型扩展为可订阅 Runtime 事件的标准协议。Nexum 只负责定义事件信封、会话级扩展上下文透传和 Hook 生命周期边界，不负责 token 统计、业务维度解析、计费或数据存储；产品通过 Plugin 自行实现这些能力。
