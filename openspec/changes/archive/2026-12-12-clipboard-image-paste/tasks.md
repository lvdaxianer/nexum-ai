# Tasks

## 1. 剪贴板图片附件

- [x] 1.1 在附件上下文中实现受支持剪贴板图片的文件名归一化与 File 转换，并在 ChatSurface composer 接入 paste 事件；先为纯图片、文字粘贴、图文并存、非法图片、尺寸约束和失败保留路径编写测试，验证 `packages/nexum-chat-surface` 定向测试与类型检查通过

## Workflow follow-up

- 完成 RED/GREEN、前端交互规范检查、计划一致性审计、code-review-spec 和 per-task audit。
- 运行根目录 `bun run check`，提交并合并到 `develop`。
- 验证集成分支后归档 `clipboard-image-paste` OpenSpec change。
