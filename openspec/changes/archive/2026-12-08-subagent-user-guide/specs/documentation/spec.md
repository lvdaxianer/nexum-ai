# Spec Delta

## ADDED Requirements

### Requirement: User documentation SHALL explain Subagent invocation and observation

The user-facing documentation SHALL explain what a Subagent is, how a user invokes one with ordinary natural language, how `subagent` differs from `subagent_fork`, and where the resulting child activity appears in the UI. It SHALL state that the current flow uses the model's Tool Calling after the Application exposes the tools, not a special `@subagent` syntax or a separate Application intent classifier.

#### Scenario: Find a natural-language invocation example

- **WHEN** a user reads the root README
- **THEN** the user can find a natural-language example that asks the main Agent to start a named Subagent with a concrete task

#### Scenario: Understand the fork variant

- **WHEN** a user wants a child to use the current Session context
- **THEN** the documentation identifies `subagent_fork` as the context-carrying variant and distinguishes it from an independent `subagent`

#### Scenario: Understand the visible result

- **WHEN** a user starts a Subagent from a ChatSurface Session
- **THEN** the documentation explains the inline receipt, right-side Subagent list, and complete read-only child interaction transcript without an input box

#### Scenario: Understand unavailable Runtime behavior

- **WHEN** the host has not configured the Subagent Runtime
- **THEN** the documentation explains that the Subagent tools and panel are unavailable rather than implying that natural language alone can create a child
