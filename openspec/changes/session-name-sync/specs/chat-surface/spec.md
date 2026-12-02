# Spec Delta

## ADDED Requirements

### Requirement: ChatSurface SHALL expose asynchronous Session name updates

ChatSurface SHALL recognize `session.name.updated` from its existing ordered event stream and SHALL expose a typed host callback containing the stable Session ID and new name. ChatSurface SHALL not create, rename, or replace Session records by itself.

#### Scenario: Update the current title

- **WHEN** current Session 收到合法 `session.name.updated`
- **THEN** ChatSurface 调用宿主回调，宿主可以更新标题而不重建 ChatSurface、清空消息或丢失输入

#### Scenario: Update a list item incrementally

- **WHEN** 宿主收到名称回调
- **THEN** 宿主只按 Session ID 更新对应列表项，其他 Session 项和当前聊天内容保持不变

#### Scenario: Name event arrives during unsent input

- **WHEN** 名称事件在用户正在编辑未发送 Prompt 时到达
- **THEN** 宿主更新展示名称但保留编辑中的 Prompt 文本和焦点状态
