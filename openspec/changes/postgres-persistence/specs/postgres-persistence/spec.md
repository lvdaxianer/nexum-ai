# Spec Delta

## Purpose

为 Nexum 提供可用于生产 Server 的 PostgreSQL 持久化组合，使多个并发 Session 能够安全保存状态、消息、执行记录、交互和事件，并在重启后恢复已提交的数据。

## ADDED Requirements

### Requirement: PostgreSQL SHALL provide a complete persistence composition

PostgreSQL persistence SHALL provide every Store and Event capability required by the existing `NexumPersistence` contract, without requiring Core or Application to know the storage technology.

#### Scenario: Runtime selects PostgreSQL persistence
- **WHEN** Application creates a Runtime with PostgreSQL persistence
- **THEN** all Runtime persistence ports are available from that composition and existing Core/Application flows do not require PostgreSQL-specific branches

#### Scenario: Existing adapter semantics are preserved
- **WHEN** Core uses Session, Message, Interaction, Execution, Configuration, Memory, Skill registration, Session Tool binding, or Event ports
- **THEN** PostgreSQL returns the same domain-level results, validation behavior, and Session isolation expected from the existing ports

### Requirement: PostgreSQL SHALL isolate concurrent Session writes

PostgreSQL persistence SHALL allow concurrent writes from independent Sessions without using a single global mutable snapshot or unbounded connection allocation.

#### Scenario: Fifty Sessions write concurrently
- **WHEN** fifty independent Sessions concurrently persist state, messages, executions, interactions, and events
- **THEN** every committed record remains associated with its original Session, no write is silently lost, and the database connection count stays within the configured pool limit

#### Scenario: Concurrent writes target different Sessions
- **WHEN** two independent Sessions persist records at the same time
- **THEN** one Session's transaction does not overwrite or delete the other Session's records

### Requirement: PostgreSQL SHALL preserve event ordering and replay

PostgreSQL persistence SHALL assign and persist per-Session event sequence values so consumers can replay events after a cursor without duplicate sequence values for committed events.

#### Scenario: Event history is replayed after restart
- **WHEN** a Runtime closes after committing Session events and a new Runtime opens the same PostgreSQL database
- **THEN** the new Runtime can read events after a supplied Session cursor in sequence order

#### Scenario: Concurrent event sequence allocation
- **WHEN** concurrent event writers request the next sequence for one Session
- **THEN** committed events have unique, increasing Session sequence values and an allocation conflict is returned as a recoverable persistence error

### Requirement: PostgreSQL migrations SHALL be repeatable and fail closed

PostgreSQL persistence SHALL initialize supported schema versions automatically, apply each migration at most once, and refuse to serve when the database schema is newer than the adapter understands.

#### Scenario: First startup initializes schema
- **WHEN** the configured database has no Nexum schema
- **THEN** startup creates the required schema and completes before the Runtime serves persistence requests

#### Scenario: Restart does not repeat migrations
- **WHEN** the Runtime starts against an already migrated database
- **THEN** startup reuses the supported schema without dropping committed data or reapplying completed migrations

#### Scenario: Future schema is rejected
- **WHEN** the database declares a schema version newer than the adapter supports
- **THEN** startup fails with a stable persistence error and does not serve requests

### Requirement: PostgreSQL failures SHALL have bounded recovery behavior

PostgreSQL persistence SHALL bound connection acquisition, query, and transaction waits, expose caller-safe persistence errors, and close the pool without leaking connections.

#### Scenario: Database is unavailable at startup
- **WHEN** PostgreSQL cannot be reached using the configured connection settings
- **THEN** Runtime startup fails explicitly with a stable persistence error and does not silently fall back to another persistence adapter

#### Scenario: Query exceeds its timeout
- **WHEN** a PostgreSQL query or transaction exceeds its configured timeout
- **THEN** the operation fails with a recoverable persistence error and does not leave the Runtime waiting indefinitely

#### Scenario: Runtime shuts down
- **WHEN** Runtime shutdown begins
- **THEN** the adapter stops accepting new database work, waits within its shutdown bound for in-flight operations, and closes all pool resources
