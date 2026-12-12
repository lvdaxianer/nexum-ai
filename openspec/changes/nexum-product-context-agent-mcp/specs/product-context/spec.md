# Spec Delta

## Purpose

为 Nexum 建立跨模型调用、Session 和运行时层次共用的单产品上下文，避免把内部资源、配置来源或执行环境误解释为独立产品。

## ADDED Requirements

### Requirement: Product context SHALL identify one Nexum product

Nexum SHALL provide one stable product context that identifies `nexum-ai` as the only product and describes Core、Application、Protocol、Server、Client、Runtime as internal layers or execution surfaces.

#### Scenario: Model receives the product boundary

- **WHEN** a model request is assembled for any new, resumed, continued or compacted Session
- **THEN** the request contains the common product context identifying only `nexum-ai`
- **AND** it does not identify a database、configuration file、client、environment or Session as another product

### Requirement: Product context SHALL be generic across domains

The common product context SHALL describe product boundaries and general execution rules only, and SHALL NOT contain the name, URL, credential or special instructions of a particular MCP、Provider、Plugin、Model or Skill.

#### Scenario: A new provider is added

- **WHEN** a concrete Provider or Tool is registered in Runtime
- **THEN** the common product context remains unchanged
- **AND** provider-specific information is supplied only through the relevant runtime capability

### Requirement: Product context SHALL be excluded from durable Session history

Nexum SHALL inject the product context as model-visible system context without storing it as a user or assistant message.

#### Scenario: Session resumes after a prior call

- **WHEN** the Session makes another model call after resuming or compacting
- **THEN** the current common product context is injected again
- **AND** no duplicate visible history message is created
