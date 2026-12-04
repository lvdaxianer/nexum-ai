# Design

## 文档结构

在两个根 README 的兼容性说明之后增加“全局角色提示词与 Session 提示词”章节。章节先用表格区分作用域，再分别说明 ChatSurface 使用路径、Client 直接调用路径和自定义适配器路径。

## 使用边界

- 全局角色提示词通过 `client.experimental.nexum.rolePrompt.update({ prompt })` 管理，面向 Runtime。
- Session 提示词通过 ChatSurface 顶部入口或 `client.experimental.nexum.session.update({ sessionID, sessionPrompt })` 管理，面向单个 Session。
- `sessionPrompt: null` 用于清除；空白内容在 ChatSurface 保存时按清除处理。
- ChatSurface 顶部入口依赖标题栏可见；`showHeader={false}` 时应明确说明入口不会显示。
- 自定义适配器未提供 `updateSessionPrompt` 时仍可查看，但编辑保存能力为只读。

## 验证

- 检查两个 README 的代码块、锚点和相对链接。
- 执行 `git diff --check`。
- 运行根目录 `bun run check`，确认文档变更没有破坏仓库门禁。
