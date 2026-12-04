# Proposal

## Why

Session 提示词编辑器已经在 ChatSurface 中可用，但根 README 还没有说明全局角色提示词和 Session 提示词的区别，也没有告诉集成方如何使用顶部入口或自定义适配器完成保存。补充这段文档可以让首次接入者按公开 API 直接完成配置。

## What Changes

- 在英文和中文根 README 中增加两层提示词的职责说明。
- 增加 ChatSurface 顶部编辑入口的操作步骤、保存/清除行为和 `showHeader` 注意事项。
- 增加通过 Client 创建、更新和清除 Session 提示词的 TypeScript 示例。
- 增加自定义 `ChatProtocolAdapter.updateSessionPrompt` 的接入说明。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

无。该变更只补充已发布能力的使用文档，不改变系统行为或协议契约。

## Impact

- 修改 `README.md` 和 `README.zh-CN.md`。
- 新增本次文档变更的 OpenSpec 追踪材料，不修改运行时代码、API 或依赖。
