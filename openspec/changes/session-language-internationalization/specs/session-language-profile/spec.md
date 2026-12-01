# Spec Delta

## Purpose

为 Nexum 定义稳定、可扩展且跨 Runtime 与 Session 的语言策略，使界面语言切换能够影响新建 Session，同时保持已有 Session 的模型语言行为不变。

## ADDED Requirements

### Requirement: Runtime SHALL support a validated locale contract

Runtime SHALL support `zh-CN`、`en-US` 和 `ja-JP`，未指定语言时 SHALL 使用 `zh-CN`，并 SHALL 拒绝不支持的 locale。

#### Scenario: Use the default locale
- **WHEN** Runtime is created without a locale
- **THEN** the current locale is `zh-CN`

#### Scenario: Reject an unsupported locale
- **WHEN** a caller provides a locale outside the supported catalog
- **THEN** Runtime returns a stable validation error and does not start with that locale

### Requirement: New Sessions SHALL capture an immutable language Prompt Profile

When a Session is created, Runtime SHALL resolve the current locale into a versioned Prompt Profile containing locale, output language, reasoning language, and the final language system Prompt, and SHALL persist that snapshot with the Session.

#### Scenario: Create an English Session
- **WHEN** the current Runtime locale is `en-US` and a Session is created
- **THEN** the Session snapshot contains `en-US`, English output/reasoning languages, and the versioned English language Prompt

#### Scenario: Switch language after Session creation
- **WHEN** an existing Chinese Session is present and the global locale changes to `ja-JP`
- **THEN** the existing Session keeps its Chinese Prompt Profile unchanged

### Requirement: Core SHALL inject the Session language profile into every model call

Core SHALL inject the Session's language Prompt Profile as a temporary system message for new, continued, recovered, and compacted model calls without persisting a duplicate visible history message.

#### Scenario: Continue a Session after a language switch
- **WHEN** a Chinese Session continues after the global locale changes to English
- **THEN** the model input still contains the Chinese Session language system message

#### Scenario: Recover a persisted Session
- **WHEN** a Session is recovered after Runtime restart
- **THEN** the next model input uses the persisted Prompt Profile version and language

### Requirement: Language Prompt SHALL constrain user-visible natural language

The language Prompt SHALL require the final answer, visible reasoning summaries, progress updates, tool explanations, Questions, permission notices, and error explanations to use the Session language while preserving code, commands, paths, identifiers, tool names, and quoted source text.

#### Scenario: Model emits visible reasoning
- **WHEN** the model provides a reasoning delta or progress explanation
- **THEN** the user-visible content follows the Session language without translating code or identifiers

#### Scenario: Provider omits reasoning
- **WHEN** the model provides no reasoning content
- **THEN** Core emits no fabricated reasoning content and only preserves the safe thinking status behavior

### Requirement: Legacy Sessions SHALL fall back safely

When persisted Session data has no language Prompt Profile, Runtime SHALL treat it as a `zh-CN` Session with the current default Prompt Profile version and SHALL preserve all existing Session data.

#### Scenario: Load a pre-language Session
- **WHEN** Runtime reads a valid historical Session without language fields
- **THEN** the returned Session uses a Chinese compatibility Profile and remains executable
