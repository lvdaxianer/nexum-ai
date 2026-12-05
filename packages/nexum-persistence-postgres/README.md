# Nexum PostgreSQL Persistence

这是 Nexum 的 PostgreSQL Persistence 适配器，面向单个 Server 进程内多个并发 Session 的生产持久化场景。

公开入口为 `createPostgresPersistence`。连接池、schema migration、Store 和 Event 实现会在后续任务中完成；数据库连接配置通过运行时注入，不写入仓库文件。
