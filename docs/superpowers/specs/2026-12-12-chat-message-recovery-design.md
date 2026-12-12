# ChatSurface 恢复时保留用户消息

日期：2026-12-12
状态：已确认

## 背景

ChatSurface 发送 Prompt 时会先乐观显示用户消息。事件序号出现间隙后，恢复流程读取最近一页 history 并直接替换消息列表；当一轮包含很多工具调用时，最近一页可能只覆盖 assistant/tool 项，导致用户刚发的问题消失。

## 设计

恢复流程继续以服务端 history/state 作为 assistant、reasoning、tool、runtime、pending interaction 和终态的权威来源，同时把恢复前已经显示、但快照页尚未包含的 user Prompt 作为必要的本地补偿项合并回去。若快照已经包含等价用户消息，则优先保留当前乐观项的附件和 Skill 展示信息，并只渲染一份。

该修复限定在 ChatSurface 的恢复边界，不扩大 history 分页、不修改 Protocol/Server，也不保留不可由权威快照重建的旧流式 assistant/tool 临时项。

## 验收

- 恢复 history 页不含当前 Prompt 时，用户气泡仍存在。
- history 已含同一 Prompt 时，不产生重复气泡。
- 现有事件恢复、pending interaction、终态和分页测试继续通过。
- `bun run check` 通过。
