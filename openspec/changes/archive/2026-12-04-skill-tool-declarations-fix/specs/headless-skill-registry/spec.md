# Spec Delta

## MODIFIED Requirements

### Requirement: Discover complete directory skills

The registry SHALL discover a directory Skill only when it contains a valid `SKILL.md`, parse its declared metadata and normalized Session Tool declarations, retain the complete relative file manifest, and expose a stable content digest without exposing the host absolute path. The digest SHALL change when the Skill's Tool Provider or Tool name declarations change. Public summaries returned by `list()` and `get()` SHALL retain those normalized declarations.

#### Scenario: Register declared Session Tools

- **GIVEN** `SKILL.md` frontmatter declares two Provider groups with multiple Tool names
- **WHEN** the registry refreshes and a caller invokes `list()` or `get()`
- **THEN** the safe Skill summary exposes the same normalized Provider IDs and Tool names
- **AND** the declaration is available to Session Tool reconciliation

#### Scenario: Register metric-view lifecycle

- **GIVEN** a configured Skill root contains `metric-view-lifecycle/SKILL.md`, `references/`, `scripts/`, and `evals/`
- **WHEN** the registry refreshes
- **THEN** the result contains the Skill ID, name, description, version, digest, and all accepted relative files
- **AND** the Skill is available to the Session resolver

#### Scenario: Tool declaration changes the digest

- **GIVEN** a ready Skill declares `dx_create_dip`
- **WHEN** its frontmatter changes to declare `dx_validate_dip`
- **THEN** the refreshed Skill has a different digest
- **AND** a restored Session can detect that its persisted Tool binding is stale

#### Scenario: Reject incomplete package

- **GIVEN** a candidate directory has no `SKILL.md`, invalid frontmatter, or an unsafe relative file
- **WHEN** the registry refreshes
- **THEN** the candidate is excluded with a stable validation code
- **AND** no partial Skill is activatable

#### Scenario: Reject invalid Tool declaration

- **GIVEN** `SKILL.md` declares an empty Provider ID, duplicate names, or a non-array name list
- **WHEN** the registry refreshes
- **THEN** the candidate is excluded with a stable Tool declaration validation code
- **AND** no partial Tool binding is activated
