# Spec Delta

## MODIFIED Requirements

### Requirement: Session tools SHALL be isolated

The Runtime SHALL expose a Session Tool only to the Session whose active Skill binding or explicit workflow catalog declares it. A Tool binding from one Session SHALL NOT affect another Session. A workflow declaring DIX-only SHALL NOT expose or execute default Host Tools such as shell, read, write or edit.

#### Scenario: Two Sessions use different Skills

- **WHEN** Session A activates a Skill that declares `dx_create_dip` and Session B does not
- **THEN** the model Tool catalog for Session A contains `dx_create_dip`
- **AND** the model Tool catalog for Session B does not contain it

#### Scenario: Cross-session execution is rejected

- **WHEN** a Tool request for Session B names a Tool bound only to Session A
- **THEN** execution fails with a stable unavailable Tool result

#### Scenario: DIX-only catalog hides Host Tools

- **WHEN** a workflow declares DIX-only and explicitly injects `dx_create_dip`
- **THEN** shell, read, write and edit are absent from the model catalog
- **AND** a crafted request for any absent Host Tool is rejected without execution

### Requirement: Model Tool catalogs SHALL be resolved per Session

Before each model request, the Runtime SHALL resolve the current Session or workflow Tool catalog and SHALL pass only the resulting definitions to the model. Default global Tools SHALL be merged only when the workflow does not request an explicit catalog. The Runtime SHALL deduplicate conflicting names deterministically and keep the resolved catalog isolated per Session/run.

#### Scenario: Global and Session tools are merged

- **WHEN** the Runtime has three global Tools and the Session has two active Skill Tools, without an explicit catalog
- **THEN** the model request contains all five available Tool definitions

#### Scenario: Removed tools disappear from the next request

- **WHEN** a Skill revision removes a Tool from its declaration
- **THEN** the next model request for the Session does not contain the removed Tool

#### Scenario: Explicit catalog does not inherit defaults

- **WHEN** a workflow injects an explicit catalog containing only two DIX Tool definitions
- **THEN** the next model request contains only those declared definitions and no default Host Tool

### Requirement: Tool lifecycle SHALL be observable

The Runtime SHALL publish Session-scoped Tool activation, reconciliation, catalog resolution, request, result, failure and release events without exposing credentials or executable implementation details. Catalog events SHALL include catalog version, declared Tool IDs, workflowId and traceId.

#### Scenario: Reconciliation is observable

- **WHEN** a Skill revision adds one Tool and removes two Tools
- **THEN** the Session event history contains the revision and safe added/removed Tool names

#### Scenario: Provider failure is safe

- **WHEN** a Provider cannot load a declared Tool
- **THEN** the Runtime publishes a safe failure event and does not include the unavailable Tool in the next model catalog

#### Scenario: Catalog resolution is auditable

- **WHEN** an explicit workflow catalog is resolved for a run
- **THEN** the event includes its version, Tool IDs, workflowId and traceId without executable code or credentials
