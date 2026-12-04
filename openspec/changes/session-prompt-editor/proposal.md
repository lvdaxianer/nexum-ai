# Proposal

## Why

当前聊天页只在顶部展示“Session 提示词语言”，用户无法直接查看或修改当前 Session 的实际提示词，导致 Session 级行为不可见、不可控。现有 Server/Client 已具备 Session 提示词更新能力，现在需要把它接入聊天页的主要工作路径。

## What Changes

- 将聊天页顶部的 Session 提示词语言标签替换为可点击的 Session 提示词入口。
- 增加弹出编辑面板，支持查看、编辑、保存、取消和清除当前 Session 提示词。
- 保存和清除使用现有 Session 更新接口；空内容按清除处理。
- 增加保存中的禁用态、成功后的本地快照更新、失败后的输入保留和错误反馈。
- 支持 Escape、点击外部、键盘焦点和窄屏布局，不丢失未保存内容。
- 保持全局角色提示词入口独立，不把 Session 提示词与全局提示词混为一层。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `headless-session-control`: 页面需要显示、编辑和保存当前 Session 的 `sessionPrompt`，并在保存失败时保留当前工作区和用户输入。

## Impact

- 影响 `packages/nexum-chat-surface` 的 ChatSurface、协议适配器类型和中英文文案/样式。
- 复用已存在的 `PUT /api/nexum/session/{sessionID}` Client 能力，不新增 HTTP 路由。
- 增加 ChatSurface 交互测试、适配器请求测试和类型检查；不改变 Core、Persistence 或 Server 的提示词语义。
