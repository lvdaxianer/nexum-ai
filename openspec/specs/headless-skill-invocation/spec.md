# headless-skill-invocation Specification

## Purpose
TBD - created by archiving change headless-skill-registry. Update Purpose after archive.

## Requirements

### Requirement: Resolve explicit skill mentions

The Session prompt pipeline SHALL resolve ready Skills explicitly supplied by the caller together with ready Skills enabled for the owning Session, preserve explicit mention ranges, and attach selected Skill metadata to the owning user message. Plain `@<skill-id>` text without an explicit Skill record SHALL remain ordinary user content.

#### Scenario: Selected skill is attached

- **GIVEN** `metric-view-lifecycle` is registered and the prompt contains a structured Skill record for `@metric-view-lifecycle`
- **WHEN** the prompt is admitted to a Session
- **THEN** the user message contains one Skill attachment with the matching ID and mention range
- **AND** the model context contains the Skill instructions and the prompt text

#### Scenario: Mentioned skill is attached

- **GIVEN** `metric-view-lifecycle` is registered and the prompt contains a selected structured `@metric-view-lifecycle` mention
- **WHEN** the prompt is admitted to a Session
- **THEN** the user message contains one Skill attachment with the matching ID and mention range
- **AND** the model context contains the Skill instructions and the prompt text

#### Scenario: Session-enabled skill is attached

- **GIVEN** `review` is enabled for Session A and the prompt contains no explicit Skill record
- **WHEN** the prompt is admitted to Session A
- **THEN** the model context contains the current `review` instructions
- **AND** Session B does not receive `review` from Session A's binding

#### Scenario: Explicit and enabled duplicates are coalesced

- **GIVEN** `review` is enabled for Session A and the prompt also contains a structured `@review` record
- **WHEN** the prompt is admitted to Session A
- **THEN** the Skill instructions are injected once
- **AND** the explicit mention metadata remains attached to the user message

#### Scenario: Plain text does not activate a skill

- **GIVEN** the prompt text contains `@metric-view-lifecycle` but the Skill is neither explicitly selected nor enabled for the Session
- **WHEN** the prompt is admitted to a Session
- **THEN** no Skill attachment or Skill activation event is produced
- **AND** the model receives the text as ordinary user content

#### Scenario: Unknown mention is safe

- **GIVEN** the structured Skill list contains `missing-skill`
- **WHEN** the prompt is admitted
- **THEN** the request returns a stable not-found diagnostic
- **AND** the coding loop does not execute tools for that request

#### Scenario: Unknown selected skill is safe

- **GIVEN** the structured Skill list contains `missing-skill`
- **WHEN** the prompt is admitted to a Session
- **THEN** the request returns a stable not-found diagnostic
- **AND** the coding loop does not execute tools for that request

#### Scenario: Unknown enabled skill is safe

- **GIVEN** Session A has a persisted binding for `missing-skill`
- **WHEN** the prompt is admitted to Session A
- **THEN** the request does not inject Skill instructions
- **AND** the binding is exposed as unavailable with a safe diagnostic

### Requirement: Apply skill permission and lifecycle controls

Skill activation SHALL be governed by `skill.use` permission, emit ordered activation/failure events, and resolve pending Skill work on Session cancellation.

#### Scenario: Denied skill does not run

- **GIVEN** a policy denies `skill.use` for the requested Skill
- **WHEN** the user mentions the Skill
- **THEN** the Session pauses for the existing Permission decision or fails with a stable denial
- **AND** no Skill script or external tool is executed

#### Scenario: Cancellation is terminal

- **GIVEN** Skill activation or a Skill-driven tool request is pending
- **WHEN** the user cancels the run
- **THEN** the pending request is resolved as cancelled
- **AND** no later Skill/tool event claims success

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

### Requirement: Skill activation SHALL reconcile declared Session Tools

When a Skill is explicitly activated or resolved from the owning Session's enabled bindings, the invocation pipeline SHALL resolve its declared Tool Providers and Tool names into Session-scoped binding metadata. Provider implementations SHALL remain lazy, and a Provider failure SHALL not make unrelated Skill instructions unavailable.

#### Scenario: Activation records declared tools

- **GIVEN** an explicitly selected Skill declares `dx_create_dip` and `dx_validate_dip`
- **WHEN** the Skill is activated for Session A
- **THEN** Session A records the Skill digest, Provider ID, and declared Tool names
- **AND** the model catalog for Session A can resolve those Tools on demand

#### Scenario: Enabled Skill restores declared tools

- **GIVEN** Session A has a persisted enabled binding for a Skill declaring `dx_create_dip`
- **WHEN** Session A starts its next model request
- **THEN** the Session Tool catalog can resolve `dx_create_dip` without requiring a new explicit mention

#### Scenario: Activation does not eagerly load an unused provider

- **GIVEN** a selected Skill declares a Provider with lazy loading
- **WHEN** the Skill activation only injects Skill instructions
- **THEN** the Provider loader is not called until the Session Tool is resolved

#### Scenario: Provider failure does not bypass Skill controls

- **GIVEN** a selected Skill declares a Tool whose Provider cannot be loaded
- **WHEN** the Session Tool catalog is resolved
- **THEN** the unavailable Tool is omitted from the model catalog
- **AND** the activation and failure remain visible through the normal Session event and Permission boundaries
