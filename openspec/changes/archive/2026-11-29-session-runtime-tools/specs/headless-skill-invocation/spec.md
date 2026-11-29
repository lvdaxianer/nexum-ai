# headless-skill-invocation Specification Delta

## ADDED Requirements

### Requirement: Skill activation SHALL reconcile declared Session Tools

When a Skill is explicitly activated for a Session, the invocation pipeline SHALL resolve its declared Tool Providers and Tool names into Session-scoped binding metadata. Provider implementations SHALL remain lazy, and a Provider failure SHALL not make unrelated Skill instructions unavailable.

#### Scenario: Activation records declared tools

- **GIVEN** an explicitly selected Skill declares `dx_create_dip` and `dx_validate_dip`
- **WHEN** the Skill is activated for Session A
- **THEN** Session A records the Skill digest, Provider ID, and declared Tool names
- **AND** the model catalog for Session A can resolve those Tools on demand

#### Scenario: Activation does not eagerly load an unused provider

- **GIVEN** a selected Skill declares a Provider with lazy loading
- **WHEN** the Skill activation only injects Skill instructions
- **THEN** the Provider loader is not called until the Session Tool is resolved

#### Scenario: Provider failure does not bypass Skill controls

- **GIVEN** a selected Skill declares a Tool whose Provider cannot be loaded
- **WHEN** the Session Tool catalog is resolved
- **THEN** the unavailable Tool is omitted from the model catalog
- **AND** the activation and failure remain visible through the normal Session event and Permission boundaries

## MODIFIED Requirements

### Requirement: Keep Skill execution inside existing tool boundaries

Skill instructions and Skill-declared Session Tools SHALL not create a bypass around coding-loop tools, file sandboxing, HTTP policy, or Permission decisions; all side effects SHALL remain observable as normal tool events. Session Tool execution SHALL verify the owning Session binding before dispatching to a Provider binding.

#### Scenario: Skill requests a shell check

- **GIVEN** the Skill instructions request a local script check
- **WHEN** the model attempts to run it
- **THEN** the request appears in the normal Permission queue with its bounded resource
- **AND** allow/deny/cancel produces the same terminal semantics as any other tool request

#### Scenario: Session Tool is used by its owner

- **GIVEN** Session A has an active binding for `dx_create_dip`
- **WHEN** the model issues a Tool request for Session A and that name
- **THEN** the request is dispatched through the Provider binding after the normal policy checks

#### Scenario: Session Tool crosses Session boundaries

- **GIVEN** Session A has an active binding for `dx_create_dip`
- **WHEN** a Tool request for Session B names `dx_create_dip`
- **THEN** the request is rejected as unavailable for Session B
- **AND** the Provider is not invoked
