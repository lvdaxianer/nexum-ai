# session-tool-runtime Specification

## Purpose

为 Nexum 提供由 Skill 声明、按 Session 隔离、在运行时懒加载并可恢复的 Tool 能力，使模型能够在每次请求中使用全局 Tool 与当前 Session Tool 的合并目录。

## Requirements

### Requirement: Skill SHALL declare session tools

Skill SHALL be able to declare one or more Tool Provider IDs and Tool names in its `SKILL.md` frontmatter. The declaration SHALL be validated before activation.

#### Scenario: Skill declares multiple tools

- **WHEN** a ready Skill declares one Provider with three Tool names
- **THEN** the Skill summary and activation result contain the normalized Provider and Tool references

#### Scenario: Invalid declaration is rejected

- **WHEN** a Skill declares an empty Provider or a non-array Tool name list
- **THEN** the Skill is marked invalid and SHALL NOT be activated

### Requirement: Session tools SHALL be isolated

The Runtime SHALL expose a Session Tool only to the Session whose active Skill binding declares it. A Tool binding from one Session SHALL NOT affect another Session.

#### Scenario: Two Sessions use different Skills

- **WHEN** Session A activates a Skill that declares `dx_create_dip` and Session B does not
- **THEN** the model Tool catalog for Session A contains `dx_create_dip`
- **AND** the model Tool catalog for Session B does not contain it

#### Scenario: Cross-session execution is rejected

- **WHEN** a Tool request for Session B names a Tool bound only to Session A
- **THEN** execution fails with a stable unavailable Tool result

### Requirement: Model Tool catalogs SHALL be resolved per Session

Before each model request, the Runtime SHALL merge the global Tool definitions with the current Session Tool definitions and SHALL pass the resulting catalog to the model. The Runtime SHALL deduplicate conflicting names deterministically.

#### Scenario: Global and Session tools are merged

- **WHEN** the Runtime has three global Tools and the Session has two active Skill Tools
- **THEN** the model request contains all five available Tool definitions

#### Scenario: Removed tools disappear from the next request

- **WHEN** a Skill revision removes a Tool from its declaration
- **THEN** the next model request for the Session does not contain the removed Tool

### Requirement: Session Tool bindings SHALL be durable through an abstract Port

The Runtime SHALL persist Session Tool binding metadata through a replaceable Persistence Port. The Port SHALL store Skill identity, Provider identity, Tool names, Skill digest, revision, and status, but SHALL NOT store executable functions, connection objects, or credentials.

#### Scenario: File adapter restores bindings

- **WHEN** a File Persistence Runtime stores an active Session Tool binding, stops, and starts with the same data directory
- **THEN** the binding metadata is available to the new Runtime

#### Scenario: SQLite is replaceable

- **WHEN** a caller provides a non-SQLite Session Tool Binding Port
- **THEN** Core and Application use that Port without changing their Session Tool behavior

### Requirement: Skill changes SHALL reconcile automatically

Before a restored Session is used for a new model request, the Runtime SHALL compare the persisted Skill digest and Tool declaration with the current Skill. Newly declared Tools SHALL become active, removed Tools SHALL become unavailable, and the Runtime SHALL persist a new binding revision.

#### Scenario: Skill adds and removes tools

- **WHEN** a persisted binding contains `A`, `B`, `C` and the current Skill declares `A`, `D`
- **THEN** `A` remains active, `B` and `C` become unavailable, and `D` becomes active for the next model request

#### Scenario: Historical revision remains auditable

- **WHEN** automatic reconciliation creates a new binding revision
- **THEN** the previous revision remains available through the event or audit history

### Requirement: Providers SHALL be lazy and generic

The Runtime SHALL load a Provider only when a declared Session Tool is resolved, and the Provider contract SHALL support local, MCP, HTTP, and other Tool implementations without making Core depend on a specific adapter.

#### Scenario: Unused Provider is not loaded

- **WHEN** a Skill is registered but no Session activates it
- **THEN** its Provider loader is not called

#### Scenario: Provider returns a generic Tool binding

- **WHEN** a local, MCP, or HTTP Provider loads a declared Tool
- **THEN** it returns the same Tool definition and execution contract used by the Session Tool Runtime

### Requirement: Tool lifecycle SHALL be observable

The Runtime SHALL publish Session-scoped Tool activation, reconciliation, request, result, failure, and release events without exposing credentials or executable implementation details.

#### Scenario: Reconciliation is observable

- **WHEN** a Skill revision adds one Tool and removes two Tools
- **THEN** the Session event history contains the revision and safe added/removed Tool names

#### Scenario: Provider failure is safe

- **WHEN** a Provider cannot load a declared Tool
- **THEN** the Runtime publishes a safe failure event and does not include the unavailable Tool in the next model catalog
