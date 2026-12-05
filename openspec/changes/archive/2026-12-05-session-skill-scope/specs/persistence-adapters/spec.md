# Spec Delta

## MODIFIED Requirements

### Requirement: Runtime SHALL accept a complete persistence composition

运行时 MUST 能够接收一组覆盖其持久化能力的组合对象，并通过统一的领域端口访问数据；Core 和 Application 不得根据运行场景直接判断文件、数据库或内存实现。运行时 MUST 为 CLI、测试和 Web/Server 提供明确且稳定的默认持久化方式，同时允许调用方覆盖默认组合。组合 MUST 包含 Session Skill binding store、Session Tool binding store 和 Skill registration store，以便恢复全局 Skill 注册及 Session 当前 Skill/Tool 状态，但不得因此把具体存储依赖引入 Core 或 Application。

#### Scenario: CLI uses file persistence

- **WHEN** CLI 创建本地 Runtime 且未显式传入自定义 Store
- **THEN** Skill 注册、Session Skill binding 和 Session Tool binding 使用同一个本地数据目录下的文件实现

#### Scenario: Test uses SQLite persistence

- **WHEN** 测试模块创建默认 Runtime
- **THEN** Skill 注册、Session Skill binding 和 Session Tool binding 使用该测试实例独立的 SQLite 数据库

#### Scenario: Test uses memory persistence

- **WHEN** 测试创建内存 Runtime
- **THEN** Skill 注册、Session Skill binding 和 Session Tool binding 在进程内可用，且不读写本地持久化文件

#### Scenario: Runtime explicitly uses memory persistence

- **WHEN** Core 单元测试或调用方显式创建内存 Runtime
- **THEN** Skill 注册、Session Skill binding 和 Session Tool binding 在进程内可用，且不读写本地持久化文件或 SQLite 数据库

#### Scenario: Web uses SQLite persistence

- **WHEN** Web/Server 创建本地 Runtime 且未显式传入自定义 Store
- **THEN** 所有 Skill 注册和 Session Skill/Tool binding 状态使用同一个 SQLite 数据库文件

#### Scenario: Web can replace persistence as a whole

- **WHEN** Web Runtime 注入另一个实现完整 Persistence 组合的适配器
- **THEN** Application 只依赖持久化端口，不需要替换或修改 Core 的业务流程

#### Scenario: Runtime can use memory persistence

- **WHEN** 调用方显式选择内存 Runtime
- **THEN** 所有被 Runtime 使用的 Skill 注册、Session Skill binding 和 Session Tool binding 能力在进程内可用，且不读写本地持久化文件或 SQLite 数据库

### Requirement: SQLite persistence SHALL initialize and recover durable state

SQLite 适配器 MUST 在数据库首次使用时初始化 Session Skill binding 所需结构，并在进程重启后从同一数据库文件恢复已提交的 binding 状态。

#### Scenario: SQLite first use initializes Session Skill state

- **WHEN** SQLite Runtime 使用一个不存在或尚未初始化的数据库文件启动
- **THEN** Session Skill binding 能够写入和读取，不要求用户手工执行数据库脚本

#### Scenario: First use initializes the database

- **WHEN** SQLite Runtime 使用一个不存在或尚未初始化的数据库文件启动
- **THEN** 适配器创建所需结构并完成 Runtime 初始化，不要求用户手工执行数据库脚本

#### Scenario: SQLite restart recovers Session Skill state

- **WHEN** Runtime 写入 Session A 的 Skill binding 后关闭，再使用同一数据库文件启动
- **THEN** 新 Runtime 能读取关闭前已经成功提交的 binding

#### Scenario: Restart recovers persisted state

- **WHEN** Runtime 写入 Session、消息、权限策略或事件后关闭，再使用同一个数据库文件启动
- **THEN** 新 Runtime 能读取关闭前已经成功提交的数据

#### Scenario: Tests use isolated databases

- **WHEN** 两个测试 Runtime 同时或先后使用默认 SQLite 测试工厂
- **THEN** 两个 Runtime 使用不同的数据库位置，任一测试写入的数据都不会出现在另一个测试中

## ADDED Requirements

### Requirement: Session Skill binding persistence SHALL be adapter-neutral

Session Skill binding persistence SHALL be exposed as an abstract Port. Every supported Persistence adapter SHALL preserve Session isolation, replacement semantics, status and digest metadata, and safe metadata boundaries. Core and Application SHALL NOT import SQLite, File, Memory, or PostgreSQL implementation types.

#### Scenario: All adapters restore binding metadata

- **WHEN** Memory、File、SQLite 或 PostgreSQL Persistence 写入 Session A 的 enabled Skill binding
- **THEN** 该适配器可以按 Session ID 读取同一 binding
- **AND** 不会恢复 Skill 源文本、可执行函数、外部连接对象或凭据

#### Scenario: Adapter implementations preserve isolation

- **WHEN** Session A 和 Session B 分别写入不同的 Session Skill bindings
- **THEN** 每种适配器读取 Session A 时不会返回 Session B 的 binding

#### Scenario: Session deletion clears binding state

- **WHEN** 现有 Session 删除操作完成
- **THEN** Session Skill binding store 不再返回被删除 Session 的 binding
- **AND** 其他 Session 与全局 Skill 注册不受影响
