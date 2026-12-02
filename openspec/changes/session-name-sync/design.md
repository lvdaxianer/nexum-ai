# Design

## Context

现有 Session Service 已经把名称持久化，Server 也已经为每个 Session 提供带序号的 SSE 事件流；但 Protocol 没有名称变化事件，Application 也没有将 ModelPort 组合成标题生成器。详见 `proposal.md` 和两个 Spec Delta。

## Goals / Non-Goals

**Goals:**

- 首条用户 Prompt 被 admission 后后台生成一次标题，并保持 Prompt 请求快速返回。
- 让显式名称、手工名称和异步生成结果具有确定的优先级。
- 使用现有 Session 事件序号、持久化和断线恢复能力通知宿主前端。
- 让 ChatSurface 只报告事件，宿主负责更新自己的 Session 列表和标题。

**Non-Goals:**

- 不把标题生成变成 Coding Loop 的额外步骤，不写入 canonical 消息历史。
- 不为所有 Session 增加全局广播通道；事件只发送到被更新的 Session。
- 不提供新的重命名 HTTP 路由，也不改变手工 `session.update` 契约。

## Decisions

### 1. 使用名称来源字段和 Core 原子更新

`SessionRecord` 增加内部可选 `nameSource`，新记录的省略名称为 `default`，显式创建和手工更新为 `manual`，自动生成后为 `generated`。公共 Session 映射不暴露该字段，旧记录按名称是否等于目录名兼容推断。

Session Service 增加 `updateGeneratedName`，复用现有 per-Session operation queue，并在写入时再次检查来源仍为 `default`。这样模型调用期间的手工改名会胜出。相比在 Server 内部用内存 Set 记录已命名 Session，该方式可跨重启并避免并发覆盖。

### 2. Application 提供轻量标题生成器

新增 `NexumSessionTitleGenerator` 端口和 Application 实现，复用当前 ModelPort。生成请求只有固定 system 指令和首条用户文本，使用 `toolChoice: "none"`，只收集 `text` chunk，不产生普通运行事件。输出在边界处去除 Markdown、引号、换行和空白，并拒绝空值与超过 40 个 Unicode 字符的结果。

相比把模型调用直接写入 Server，Application 组合器能复用已配置模型、保持依赖方向，并让 Core/Application 测试可以使用真实的轻量 ModelPort。

### 3. Server 在 admission 成功后异步发布事件

Server 在确认首条 Prompt admission 成功后 `void` 启动标题任务。任务先生成，再调用原子 `updateGeneratedName`，最后使用 `eventHub.nextSequence` 发布 `session.name.updated`，事件数据只包含 `name` 和 `updatedAt`。模型失败、名称无效或事件发布失败只写 caller-safe 内部诊断，不改变已经接受的 Prompt。

相比等待标题生成再返回 accepted，异步方式不会让标题模型延迟阻塞首条任务；相比只让前端在 `run.settled` 后轮询，事件可以覆盖标题生成晚于运行结算的情况。

### 4. ChatSurface 使用最小宿主回调

新增 `onSessionNameChange(sessionID, name, updatedAt)`，在已有 SSE 消费处处理 `session.name.updated`。组件不持有宿主 Session 列表，也不自行调用 list/update；宿主用稳定 ID 合并单项，保留其它项、当前输入和 ChatSurface 生命周期。

## Risks / Trade-offs

- **额外模型调用增加成本和延迟** → 只对无名称的首条 Prompt 调用一次，失败不重试、不阻塞主运行。
- **模型返回不适合作为标题的文本** → 生成器限制 system 指令、单行、40 字符，并在边界清洗；无效结果保持目录名。
- **标题生成与手工改名并发** → Core 操作队列和 `nameSource` 条件写入保证手工名称不可被覆盖。
- **事件发布失败导致在线页面暂时过时** → Session 数据已先持久化；宿主下次加载 state/list 会获得最新值，事件流仍使用持久化序号恢复可见事件。
- **旧记录没有名称来源字段** → 仅把名称等于目录 basename 的旧记录视为默认，旧的自定义名称不自动覆盖。

## Migration Plan

新字段为可选字段，File/SQLite/Memory 记录无需一次性迁移；读取旧记录时执行兼容推断。先发布包含新事件类型的 Server/Client，再发布使用回调的前端；旧客户端会忽略未知 SSE 事件，仍可通过后续 state/list 看到持久化名称。回滚时停止标题生成调用即可，不需要回滚已有名称数据。

## Open Questions

无。标题长度、命名优先级和事件形状已在 Spec Delta 中确定。
