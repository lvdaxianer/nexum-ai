# Persistence Adapters

## Purpose

让同一套 Nexum Core/Application 能够按运行场景切换本地文件、进程内存和数据库等持久化实现，并保持 Session、消息历史、权限交互及事件回放的可观察行为一致。

## Requirements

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

### Requirement: Persistence compositions SHALL preserve port semantics

每种组合实现 MUST 遵守现有 Store/Port 的输入校验、错误语义、幂等行为和 Session 范围；组合层不得复制领域规则或改变单项 Store 的公开契约。

#### Scenario: Session deletion removes related state

- **WHEN** 调用持久化组合删除一个 Session
- **THEN** 该组合能按现有端口语义删除或清理该 Session 关联的消息、交互和事件状态

#### Scenario: Event history supports replay

- **WHEN** 客户端使用 Session 和事件游标重新订阅
- **THEN** 组合提供的事件能力返回游标之后的历史事件，并继续交付后续事件

### Requirement: Credential persistence SHALL remain separately replaceable

模型和 MCP 凭据 MUST 通过独立凭据端口注入；普通配置读取不得暴露凭据明文，CLI 与 Web 可以分别选择本地安全存储和外部密钥存储。

#### Scenario: Safe configuration response

- **WHEN** 读取模型配置或 MCP 配置
- **THEN** 返回的配置只表示凭据是否已配置或引用信息，不直接返回凭据明文

#### Scenario: Web credential backend changes

- **WHEN** Web 从数据库凭据实现切换到密钥管理服务
- **THEN** 不需要修改 Core、Session 或消息持久化代码

### Requirement: Session Tool binding persistence SHALL be adapter-neutral

Session Tool binding persistence SHALL be exposed as an abstract Port. Every adapter SHALL preserve Session isolation, replacement semantics, revision ordering, and safe metadata boundaries. Core and Application SHALL NOT import SQLite, file, or memory implementation types.

#### Scenario: File adapter restores binding metadata

- **GIVEN** a File Persistence Runtime stores an active binding for Session A
- **WHEN** the Runtime restarts with the same data directory
- **THEN** Session A can restore the binding metadata
- **AND** no executable function or external connection object is restored from persistence

#### Scenario: Custom adapter is sufficient

- **GIVEN** a caller provides an adapter implementing the Session Tool binding Port
- **WHEN** the Runtime starts and resolves Session Tool catalogs
- **THEN** Core and Application use that Port without checking the adapter's storage technology

#### Scenario: Binding revisions are replaceable and ordered

- **GIVEN** a Session binding revision is replaced after Skill reconciliation
- **WHEN** the adapter commits the replacement
- **THEN** the current revision is readable by Session ID
- **AND** the prior revision remains available only through the adapter's audit/event capability when supported by the composition

#### Scenario: Session deletion clears binding state

- **GIVEN** Session A has persisted Session Tool binding metadata
- **WHEN** the existing Session deletion operation completes
- **THEN** Session A's current binding metadata is deleted or tombstoned according to the Port contract
- **AND** Session B's bindings are unchanged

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

### Requirement: PostgreSQL Session 删除 SHALL 具备有限锁等待和一致性

PostgreSQL Persistence SHALL 在单一事务中删除 Session 关联状态，并为可能等待并发写入的删除操作设置有限锁等待；超出边界时事务 SHALL 回滚并返回稳定、可恢复的错误。

#### Scenario: 删除关联持久化状态
- **WHEN** 非运行中的 Session 被删除
- **THEN** PostgreSQL 组合 SHALL 清理消息、交互、执行、事件、事件序号、Session Skill/Tool binding、子代理和记录
- **AND** 其他 Session 的数据保持不变

#### Scenario: 活动执行阻止删除
- **WHEN** Session 存在活动执行声明或仍处于运行状态
- **THEN** 删除 SHALL 在进入数据库清理前返回稳定的 Session 运行冲突
- **AND** 不得部分删除该 Session 的数据

#### Scenario: 锁等待超时回滚
- **WHEN** 删除事务无法在锁等待上限内取得所需锁
- **THEN** PostgreSQL SHALL 回滚本次事务并返回 caller-safe 的持久化错误
- **AND** Session 及其关联状态仍可被后续重试读取
