# Spec Delta

## ADDED Requirements

### Requirement: Session history SHALL preserve selected Skill metadata without Skill source text

Canonical user messages and their public history representation SHALL preserve the selected Skill ID, display name and mention range when one was explicitly submitted. History reconstruction SHALL not infer Skill metadata by scanning the user message text and SHALL not expose Skill instruction content.

#### Scenario: Restore a selected Skill
- **GIVEN** a canonical user message was submitted with a structured `@review` Skill record
- **WHEN** a client loads the Session history
- **THEN** the user message contains the selected Skill metadata and its mention range
- **AND** the history does not contain the Skill instruction file contents

#### Scenario: Restore plain `@skill` text
- **GIVEN** a canonical user message contains explanatory text with `@review` but was submitted with no Skill record
- **WHEN** a client loads the Session history
- **THEN** the message contains no Skill metadata for `review`
- **AND** the client renders the text as ordinary user content

#### Scenario: Preserve metadata through pagination
- **GIVEN** a selected Skill message is returned on an earlier history page
- **WHEN** the client loads that page using the existing cursor and snapshot
- **THEN** the selected Skill metadata remains attached to the same user message without duplication
