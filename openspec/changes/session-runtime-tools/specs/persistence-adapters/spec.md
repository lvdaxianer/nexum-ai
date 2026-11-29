# Persistence Adapters Specification Delta

## MODIFIED Requirements

### Requirement: Runtime SHALL accept a complete persistence composition

运行时 MUST 能够接收一组覆盖其持久化能力的组合对象，并通过统一的领域端口访问数据；Core 和 Application 不得根据运行场景直接判断文件、数据库或内存实现。运行时 MUST 为 CLI、测试和 Web/Server 提供明确且稳定的默认持久化方式，同时允许调用方覆盖默认组合。组合 MUST 包含 Session Tool binding store，以便恢复 Session 当前绑定元数据，但不得因此把 Tool 实现依赖引入 Core 或 Application 的持久化层。

#### Scenario: CLI uses file persistence

- **WHEN** CLI 创建本地 Runtime 且未显式传入自定义 Store
- **THEN** Session、消息历史、模型配置、权限策略、交互、事件历史、Memory、Skill 注册、MCP 配置和 Session Tool binding 使用同一个本地数据目录下的文件实现

#### Scenario: Test uses SQLite persistence

- **WHEN** 测试模块创建默认 Runtime
- **THEN** 所有被 Runtime 使用的持久化能力使用该测试实例独立的 SQLite 数据库，且测试结束后不会污染其他测试或开发环境数据

#### Scenario: Test uses memory persistence

- **WHEN** 测试创建内存 Runtime
- **THEN** 所有被 Runtime 使用的持久化能力在进程内可用，且不读写本地持久化文件

#### Scenario: Runtime explicitly uses memory persistence

- **WHEN** Core 单元测试或调用方显式创建内存 Runtime
- **THEN** 所有被 Runtime 使用的持久化能力在进程内可用，且不读写本地持久化文件或 SQLite 数据库

#### Scenario: Web uses SQLite persistence

- **WHEN** Web/Server 创建本地 Runtime 且未显式传入自定义 Store
- **THEN** 所有被 Runtime 使用的持久化能力使用同一个 SQLite 数据库文件

#### Scenario: Runtime can use memory persistence

- **WHEN** 调用方显式选择内存 Runtime
- **THEN** 所有被 Runtime 使用的持久化能力在进程内可用，且不读写本地持久化文件或 SQLite 数据库

#### Scenario: Web can replace persistence as a whole

- **WHEN** Web Runtime 注入数据库组合
- **THEN** 应用层只依赖持久化端口，不需要替换或修改 Core 的业务流程

## ADDED Requirements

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
