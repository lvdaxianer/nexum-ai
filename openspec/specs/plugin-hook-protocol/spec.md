# plugin-hook-protocol Specification

## Purpose
为产品提供可扩展的 Plugin Hook 标准：在 Session 级别原样透传产品自定义上下文和 Runtime 事件，让第三方自行实现统计、聚合、计费或外部系统对接，而不把业务维度和 token 统计实现耦合进 Nexum。

## Requirements

### Requirement: Hook exports declare a stable subscription contract

Plugin manifests SHALL be able to declare a Hook export with protocol version, `session` scope, and subscribed Runtime event types. The first protocol version SHALL keep Hook delivery aligned with the Session that owns the opaque extension context.

#### Scenario: Session-level Hook is declared

- **WHEN** a Plugin manifest declares a Hook export with `scope: "session"` and one or more Runtime event types
- **THEN** the Plugin summary exposes that declaration without executing the Plugin entrypoint

### Requirement: Session extension context is opaque and transparent

The host MAY attach a JSON-compatible `extensionContext` object to a Session. Nexum SHALL carry the object unchanged to matching Plugin Hook events and SHALL NOT require or interpret business fields.

#### Scenario: Product-specific context reaches a Hook

- **WHEN** a Session is created with an `extensionContext` object
- **THEN** every matching event for that Session contains the same context object
- **AND** Nexum does not rename, filter, calculate, or otherwise interpret its fields

### Requirement: Hook events use a versioned envelope

Each Plugin Hook event SHALL include a protocol version, stable event ID, event type, occurrence time, Session identity, optional Run correlation fields, the opaque Session extension context, and event-specific data.

#### Scenario: Hook receives a model event

- **WHEN** a Runtime event matches a subscribed Hook
- **THEN** the Hook receives the versioned envelope and can correlate the event to its Session and Run without querying Nexum internals

### Requirement: Hooks are observational extensions

Hook execution SHALL NOT mutate the event, alter model decisions, or change the primary Run result. A Hook failure SHALL be isolated from the primary Runtime execution and SHALL be exposed through Plugin diagnostics.

#### Scenario: Hook handler fails

- **WHEN** a subscribed Hook rejects while handling an event
- **THEN** the Session or Run keeps its existing result
- **AND** the Plugin Runtime records a stable diagnostic for the failed Hook

### Requirement: Nexum does not implement token metering

The Hook protocol SHALL allow Provider-reported model usage to be forwarded as optional event data, but Nexum SHALL NOT calculate, aggregate, price, persist, or report token consumption. Products and Plugins own those behaviors.

#### Scenario: Provider usage is absent

- **WHEN** a model Provider does not return usage data
- **THEN** the Hook event leaves usage absent or marks it unavailable
- **AND** Nexum does not create an estimated token value
