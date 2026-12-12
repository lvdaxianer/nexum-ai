# Design

## Context

事件序号间隙恢复会并行读取 Session state 和有限分页的 canonical history。当前恢复流程通过 `rebuildChatSnapshot` 生成历史项与 pending 交互，再直接替换 `chatItems`。当历史页被大量 tool call/result 占满时，已经乐观渲染的 user Prompt 可能不在该页中。详见 `proposal.md`。

## Goals / Non-Goals

**Goals:**

- 恢复后继续以 canonical history 重建 assistant、reasoning、tool 和 runtime 状态项。
- 保留当前 UI 中尚未被 canonical history 覆盖的 user Prompt。
- 按 user Prompt 的稳定内容做 reconciliation，避免乐观项与历史项重复。
- 保持 pending interaction、事件高水位、分页游标和现有重连语义不变。

**Non-Goals:**

- 不改变 Server 的历史分页协议或默认页大小。
- 不引入新的消息 ID、run/turn 协议字段或持久化结构。
- 不保留恢复前已经过期的 thinking、assistant 或 tool 临时条目；这些由权威快照重建。

## Decisions

### 1. 在恢复边界合并当前 user 项

新增一个纯函数式的恢复合并路径，使 `rebuildChatSnapshot` 接收可选的当前 UI 项。先从 history/state 生成权威快照，再使用现有的 user 内容 reconciliation 保留当前 user 项；恢复流程传入恢复前的 `chatItems`，不再直接丢弃它们。

选择该方案，是因为问题发生在 UI 恢复边界，修复可以限制在 ChatSurface。扩大历史页会增加网络和渲染成本，修改 Protocol/Server 则会把一个客户端一致性问题扩展成跨包契约变更。

### 2. canonical history 覆盖 assistant/tool，当前 user 只作为缺失补偿

恢复后的 assistant、reasoning、tool、runtime 和 terminal 状态以 canonical history/state 为准，避免旧 SSE 投影与恢复结果重复。当前仅保留 kind 为 `user` 且在恢复页中找不到等价 `sourceContent` 的项；已被历史覆盖的 Prompt 使用一次，带附件或 Skill 元数据的乐观项优先保留。

### 3. 用回归测试锁定分页缺失场景

在 `event-recovery.test.ts` 中构造一个当前包含乐观 user Prompt 的列表，以及只包含 assistant/tool 的恢复历史页，断言恢复结果仍包含该 Prompt 且不重复。保留现有恢复终态和 pending interaction 测试，确保修复不改变恢复状态机。

## Risks / Trade-offs

- [Risk] 恢复快照暂时落后于刚提交的 Prompt，短时间内会保留一个尚未出现在 history 页的 user 项 → [Mitigation] 仅保留已有 user 项；后续 history reconciliation 会按 `sourceContent` 去重。
- [Risk] 恢复历史页中的 assistant/tool 项没有实时时间戳 → [Mitigation] 不改变既有 `at=0` 历史排序策略，仅修复恢复时的列表覆盖边界。
- [Risk] 旧 SSE 流式 assistant 内容可能尚未落盘 → [Mitigation] 恢复仍以 canonical snapshot 为准，避免显示无法由服务端重放的临时内容；用户 Prompt 是必须保留的最小不可逆事实。
