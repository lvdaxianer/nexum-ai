# Spec Delta

## MODIFIED Requirements

### Requirement: Model Tool catalogs SHALL be resolved per Session

Before each model request, the Runtime SHALL resolve the current Session or workflow Tool catalog and SHALL pass only the resulting definitions to the model. When an activation does not provide explicit declarations, the Runtime SHALL use the declarations retained by the Registry summary. Default global Tools SHALL be merged only when the workflow does not request an explicit catalog. The Runtime SHALL deduplicate conflicting names deterministically and keep the resolved catalog isolated per Session/run.

#### Scenario: Registry summary activates a workflow Provider

- **WHEN** a ready Skill summary returned by the Registry declares `dx_create_dip` for Provider `dix`
- **AND** a Session resolves its catalog without an overriding explicit declaration list
- **THEN** the Runtime loads Provider `dix`
- **AND** the resulting catalog contains `dx_create_dip`
- **AND** the Provider list is not empty

#### Scenario: Global and Session tools are merged

- **WHEN** the Runtime has three global Tools and the Session has two active Skill Tools, without an explicit catalog
- **THEN** the model request contains all five available Tool definitions

#### Scenario: Removed tools disappear from the next request

- **WHEN** a Skill revision removes a Tool from its declaration
- **THEN** the next model request for the Session does not contain the removed Tool

#### Scenario: Explicit catalog does not inherit defaults

- **WHEN** a workflow injects an explicit catalog containing only two DIX Tool definitions
- **THEN** the next model request contains only those declared definitions and no default Host Tool
