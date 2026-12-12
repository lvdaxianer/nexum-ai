# test-mcp-fixture Specification

## Purpose
为测试和 Test Workbench 提供一个不依赖外网、可参数化且行为接近真实 MCP Server 的统一 fixture，使 MCP 的工具、资源、Prompt、连接故障和生命周期都能被稳定验证。

## Requirements

### Requirement: Parameterized MCP tool results

测试 MCP MUST 根据调用参数执行确定性的查询、计算或写入，并返回包含可读文本和结构化字段的 MCP 结果，而不是对所有输入返回固定内容。

#### Scenario: Search returns filtered paginated documents

- **WHEN** caller invokes `search_documents` with a keyword, category, page size and optional `includeContent`
- **THEN** result contains matching documents, total count, the applied filters and a deterministic `nextCursor`; full content is present only when `includeContent` is true

#### Scenario: Create affects later reads

- **WHEN** caller invokes `create_test_record` with a title, category, tags and metadata, then invokes `search_documents` for that category
- **THEN** the newly created record is returned with a stable generated identity and the original fields

#### Scenario: Calculate returns grouped metrics

- **WHEN** caller invokes `calculate_metrics` with a project, date range and `groupBy`
- **THEN** result contains totals, averages, trend values and deterministic grouped rows for the requested range

### Requirement: Rich MCP catalog

测试 MCP MUST expose可发现的 Tools、Resources 和 Prompts，并且每个条目包含可用于调用或读取的描述和参数信息。

#### Scenario: Catalog exposes tools with schemas

- **WHEN** caller requests the MCP tool catalog
- **THEN** catalog includes search, document read, metrics, create, slow, flaky and error tools with required and optional parameter schemas

#### Scenario: Resources provide structured project data

- **WHEN** caller reads the catalog, report or record resource
- **THEN** resource returns deterministic text or JSON content, and an unknown resource returns a stable not-found error

#### Scenario: Prompts expose useful arguments

- **WHEN** caller requests the prompt catalog and reads a summary or investigation prompt with arguments
- **THEN** prompt contains the declared argument values in a deterministic prompt message

### Requirement: Controlled failure and lifecycle scenarios

测试 MCP MUST allow测试代码选择连接、调用、延迟、重试、授权和退出行为，并记录每次连接与调用，以便验证 Runtime 的状态机和清理逻辑。

#### Scenario: Flaky operation recovers

- **WHEN** `flaky_operation` is configured to fail for the first N attempts and is invoked repeatedly
- **THEN** the first N results are stable MCP errors and the next result succeeds without losing the invocation count

#### Scenario: Slow operation is cancellable

- **WHEN** `slow_operation` is configured with a delay and its request signal is aborted
- **THEN** the operation stops promptly and the fixture records the cancellation rather than returning a successful result

#### Scenario: Server requests authorization

- **WHEN** a connection or operation is configured as authorization-required
- **THEN** Runtime observes the `needs_auth` behavior and the fixture does not expose credentials in status or results

#### Scenario: Server closes unexpectedly

- **WHEN** the stdio test process or HTTP fixture is configured to close after a connection or call
- **THEN** the client observes a connection failure and the fixture can be closed and recreated without leaking resources

### Requirement: Reusable transport adapters

同一场景 MUST be usable through an in-process Connector, a real stdio MCP process and a loopback HTTP MCP Server, with equivalent catalog and parameterized result semantics.

#### Scenario: In-process mode supports fast tests

- **WHEN** a test creates the fixture in in-process mode and injects its Connector into Runtime
- **THEN** Runtime can register, discover and call the fixture without spawning a child process or opening a network listener

#### Scenario: Stdio mode speaks MCP protocol

- **WHEN** a test starts the stdio fixture through the configured command and args
- **THEN** the official MCP client can initialize it, list Tools/Resources/Prompts, call a parameterized Tool and close the process

#### Scenario: HTTP mode is loopback-only

- **WHEN** a test starts the HTTP fixture
- **THEN** it serves MCP requests only on a local ephemeral address, supports the same scenario engine, and exposes a close operation for deterministic cleanup

### Requirement: Test Workbench injection is deterministic

Test Workbench MUST default to a local `test-mcp` registration with deterministic data, and MUST allow a named environment scenario to exercise controlled failure behavior without accessing external services.

#### Scenario: Default Workbench exposes test MCP

- **WHEN** Test Workbench starts without a scenario override
- **THEN** Runtime registers the Global `test-mcp`, connects it through the local fixture, and the Client can list its status and tools

#### Scenario: Scenario override is isolated

- **WHEN** `NEXUM_TEST_MCP_SCENARIO` is set to a supported scenario such as slow, flaky, error or needs-auth
- **THEN** only the test MCP behavior changes, the selected behavior is observable in the Runtime status or tool result, and no real credential or external network is used

### Requirement: Fixture state is observable and resettable

测试 MCP MUST expose a test-only controller that can reset mutable data, inspect calls and attempts, change scenarios and wait for a named call without changing production MCP interfaces。

#### Scenario: Reset returns baseline data

- **WHEN** a test creates records, changes a scenario and then invokes controller reset
- **THEN** records, counters, calls and scenario state return to the documented baseline

#### Scenario: Calls are inspectable

- **WHEN** a Tool, Resource or Prompt is invoked through any fixture transport
- **THEN** the controller records the operation, normalized parameters, result kind and cancellation or error outcome without recording secrets
