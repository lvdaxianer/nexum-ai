# headless-session-control Specification

## Purpose
让页面成为 Coding Task 的唯一操作入口，能够创建、选择、恢复、推进和停止 Session，并在网络或页面刷新后继续看到可信的运行状态。

## Requirements

### Requirement: 页面可以管理 Session 生命周期

Headless Service SHALL 提供创建、列出、查询、Fork 和取消 Session 的稳定接口，页面 SHALL 能基于这些接口选择当前任务并显示其目录、生命周期状态和 `sessionPrompt`；Session 提示词 SHALL 支持独立更新。Fork SHALL 返回一个新的稳定 Session ID，并将新 Session 初始化为 `idle`。

#### Scenario: 创建并选中 Session
- **WHEN** 用户在页面提交一个可读写的工作目录和可选的 `sessionPrompt`
- **THEN** 页面创建 Session、将其设为当前 Session，并显示 `idle` 状态和已保存的提示词

#### Scenario: 列出并切换历史 Session
- **WHEN** 页面请求 Session 列表并选择其中一个 Session
- **THEN** 页面显示该 Session 的目录、状态和 `sessionPrompt`，并重新连接该 Session 的事件流

#### Scenario: 更新当前 Session 提示词

- **WHEN** 用户为已存在的 Session 保存新的 `sessionPrompt`
- **THEN** 服务只更新该 Session 的提示词，不改变其他 Session 或全局角色提示词

#### Scenario: Fork 并选中新 Session
- **WHEN** 用户在左侧某个 Session 卡片的操作菜单中点击“Fork 会话”
- **THEN** 页面调用该 Session 的 Fork 能力，不要求用户重新输入名称
- **AND** 服务创建拥有不同 ID、默认名称为 `原会话名 (Fork)` 且状态为 `idle` 的新 Session
- **AND** 新 Session 保留源 Session 的 `sessionPrompt`
- **AND** 页面只在请求成功后将新 Session 增量加入列表并自动选中它

#### Scenario: Fork 请求进行中阻止重复操作
- **WHEN** 用户已经对某个 Session 发起 Fork 且请求尚未结束
- **THEN** 该 Session 的 Fork 操作显示进行中状态并被禁用
- **AND** 页面不得发送第二个等价的 Fork 请求

#### Scenario: Fork 失败保留当前工作区
- **WHEN** Fork 请求失败
- **THEN** 页面保留原 Session 列表、当前选中的 Session 和原有输入状态
- **AND** 页面展示 caller-safe 的失败消息，并允许用户再次发起 Fork

#### Scenario: 拒绝无效工作目录
- **WHEN** 用户提交不存在、非绝对路径或不可读写的目录
- **THEN** 服务返回稳定的 caller-safe 错误，页面保留用户输入并提示可恢复原因

### Requirement: 页面 SHALL provide a visible Session prompt editor

页面 SHALL 在当前 Session 的聊天工作区提供可发现的提示词入口，并允许用户查看当前已保存的 `sessionPrompt`；未设置时 SHALL 显示明确的空状态。

#### Scenario: 打开当前 Session 提示词

- **WHEN** 用户点击聊天页顶部的 Session 提示词入口
- **THEN** 页面打开编辑面板并显示当前 Session 已保存的提示词

#### Scenario: 当前 Session 没有提示词

- **WHEN** 当前 Session 没有 `sessionPrompt`
- **THEN** 编辑面板显示空状态和可直接输入的编辑控件，不显示其他 Session 的提示词

### Requirement: 页面 SHALL save or clear the current Session prompt reliably

页面 SHALL 通过现有 Session 更新能力保存当前 Session 提示词；保存期间 SHALL 禁止重复提交，成功后 SHALL 更新当前面板状态，空内容 SHALL 清除提示词。

#### Scenario: 保存新的 Session 提示词

- **WHEN** 用户输入非空提示词并确认保存
- **THEN** 页面发送当前 Session ID 和新提示词，保存成功后显示已保存内容

#### Scenario: 清除 Session 提示词

- **WHEN** 用户清空编辑框并确认保存，或点击清除操作
- **THEN** 页面将当前 Session 提示词清除，并显示未设置状态

#### Scenario: 保存期间重复操作

- **WHEN** Session 提示词保存请求尚未完成
- **THEN** 保存和清除操作进入忙碌态，页面不得发送第二个等价请求

### Requirement: 页面 SHALL preserve prompt drafts and explain save failures

提示词编辑失败时 SHALL 保留用户输入、停止忙碌态并展示可理解的错误；关闭编辑面板不得静默丢弃未保存草稿。

#### Scenario: 保存失败

- **WHEN** Session 更新请求返回错误或网络失败
- **THEN** 页面保留编辑内容、显示错误和可再次保存的操作

#### Scenario: 关闭有未保存修改的面板

- **WHEN** 用户在编辑内容已变化但尚未保存时尝试通过 Escape 或点击外部关闭
- **THEN** 页面保留编辑面板或明确要求用户取消/继续编辑，不得直接丢弃草稿

### Requirement: 页面可以提交和停止 Coding Task

页面 SHALL 通过统一控制区提交 Prompt、取消当前运行，并在请求进行期间阻止重复提交；服务 SHALL 返回明确的 accepted、completed、failed、cancelled 或 timeout 状态。取消操作 SHALL 幂等：Session 已结束、已取消或连接已断开时，重复取消 MUST 返回稳定结果，不得抛出未分类异常。

#### Scenario: 提交 Prompt
- **WHEN** 当前 Session 为 `idle` 且用户提交非空 Prompt
- **THEN** 页面显示运行中状态并通过事件流展示后续运行事件

#### Scenario: 取消运行
- **WHEN** 当前 Session 正在运行且用户点击取消
- **THEN** 页面显示取消进行中，收到 `run.cancelled` 和对应 Session 终态后恢复可操作状态

#### Scenario: 重复点击提交
- **WHEN** Prompt 请求尚未返回且用户再次点击提交
- **THEN** 页面不发出第二个等价请求，并保持输入内容和进行中反馈

#### Scenario: 重复取消已结束 Session
- **WHEN** Session 已完成、已取消或事件连接已断开，客户端再次发送 cancel
- **THEN** 服务返回幂等结果或稳定的 Session/transport 错误，不抛出未分类异常，也不启动新的运行

### Requirement: 页面可以恢复事件与运行队列

页面 SHALL 能重新连接当前 Session 的 SSE 事件流，并刷新待审批权限和待回答 Question；事件内容 SHALL 继续经过服务端安全脱敏。收到当前 Session 的完成、失败、取消或 timeout 终态事件后，页面 SHALL 按稳定 Session ID 增量更新 Session 列表中的对应状态，不得要求用户手动刷新列表才能看到本轮结果。页面还 SHALL 能读取 execution/recovery 状态，并在重启恢复、恢复耗尽或恢复等待人工操作时显示 caller-safe 状态。事件流断开或出现序号 gap 后 SHALL 使用最新 state、messages、交互请求和子代理目录快照重建页面状态，并从快照游标继续订阅；同步失败 SHALL 保留真实业务状态并提供显式重试，不得将传输失败伪造成业务终态。

#### Scenario: 运行完成后同步 Session 列表

- **WHEN** 当前 Session 收到 `run.settled` 或对应的终态事件
- **THEN** 左侧 Session 列表中的该项立即显示 `completed`、`failed`、`cancelled` 或 `timeout`，其他 Session 项保持不变

#### Scenario: 页面刷新后恢复

- **WHEN** 页面重新加载且存在当前 Session 标识
- **THEN** 页面加载该 Session 的分页消息历史、重新连接事件流并刷新权限、Question、Session 状态、execution/recovery 状态和子代理目录，不要求用户重新创建任务

#### Scenario: 事件流断开

- **WHEN** SSE 连接断开
- **THEN** 页面显示断线状态，保留已展示的事件，并按有限重连策略携带最后事件游标重新连接；重连耗尽时显示稳定的 `NEXUM_TRANSPORT_ERROR`

#### Scenario: 事件序号出现 gap

- **WHEN** 客户端收到无法连续消费的事件序号
- **THEN** 页面读取最新 state、messages、pending interactions 和子代理目录，重建可见状态，并从快照最高游标继续订阅

#### Scenario: 快照恢复失败

- **WHEN** state、messages 或子代理目录读取失败
- **THEN** 页面保留最后一个真实业务状态，显示可理解的同步错误和重试入口，不得把同步错误更新为 `failed`、`cancelled` 或 `completed`

#### Scenario: 显示重启后的恢复状态

- **WHEN** Session 存在未完成 claim 且服务已重新启动
- **THEN** 页面显示恢复中、等待人工继续或恢复次数耗尽等稳定状态
- **AND** 页面不展示内部锁、恢复文件路径或原始异常堆栈

### Requirement: 父 Session 终态 SHALL 收敛直接子代理

当父 Session 因完成、失败、取消或 timeout 进入终态时，服务 SHALL 在发布父终态可观察结果前取消所有仍活动的直接子代理，并保留每个子代理的稳定终态和安全原因。

#### Scenario: 父 Session timeout 收敛子代理

- **WHEN** 父 Session timeout 且直接子代理正在运行或等待 Permission
- **THEN** 所有直接子代理进入 `cancelled` 终态，父 Session 保持 `failed`，并且父事件流包含可关联的子代理 settled 摘要

#### Scenario: 父 Session failure 收敛子代理

- **WHEN** 父 Session 因非取消错误进入 `failed`
- **THEN** 服务停止仍活动的直接子代理，子代理不会继续发布运行中状态，且历史和目录查询返回一致的终态

#### Scenario: 子代理已终态时父 Session 收敛

- **WHEN** 父 Session 进入终态前某个子代理已经 `completed`、`failed` 或 `cancelled`
- **THEN** 服务保留该子代理原有终态，不重复执行其工具或 Prompt，并使父目录更新幂等

### Requirement: Session 生命周期 SHALL 保留 Agent 模式

Session 的创建、列表、查询、更新和状态同步 SHALL 保留当前 Agent 模式；缺少历史模式数据时 SHALL 以 Build 作为兼容值。

#### Scenario: 列表返回当前模式

- **WHEN** 页面请求 Session 列表
- **THEN** 每个 Session 项包含 `plan` 或 `build` 模式

#### Scenario: 状态更新不丢失模式

- **WHEN** Session 从 idle 进入 running 或 terminal 状态
- **THEN** 状态响应和页面增量更新继续保留原 Agent 模式

### Requirement: Session 创建 SHALL 接受初始 Agent 模式

Session 创建接口 SHALL 接受可选的 `mode` 和 `sessionPrompt` 参数，并在任一参数校验失败时不创建部分 Session 或修改现有 Session。

#### Scenario: 创建 Build Session

- **WHEN** 用户提交工作目录、`mode: "build"` 和可选的 `sessionPrompt`
- **THEN** 服务创建 Build Session 并返回其稳定标识、模式和提示词

#### Scenario: 拒绝非法创建模式

- **WHEN** 创建请求携带非法 mode
- **THEN** 服务返回 caller-safe 参数错误，且 Session 列表不增加记录

#### Scenario: 拒绝非法创建提示词

- **WHEN** 创建请求携带非法或超长 `sessionPrompt`
- **THEN** 服务返回 caller-safe 参数错误，且 Session 列表不增加记录

### Requirement: Agent 模式切换 SHALL 遵守 Session 运行边界

空闲或终态 Session SHALL 支持幂等地切换 Plan/Build；运行中的 Session SHALL 拒绝改变模式并保留原值。

#### Scenario: 空闲 Session 切换模式

- **WHEN** 用户对 idle Session 选择另一个合法模式
- **THEN** 服务持久化新模式并返回更新后的 Session

#### Scenario: 运行中拒绝切换

- **WHEN** 用户对 running Session 请求不同模式
- **THEN** 服务返回稳定冲突错误，且原模式保持不变

### Requirement: Session 删除 SHALL 在有限时间内完成或失败

Headless Service SHALL 为 Session 删除提供明确的成功、运行冲突、锁等待超时和内部失败终态；页面不得因删除请求未完成而永久保持忙碌状态。页面检测到父 Session 树中存在活动子 Session 时 SHALL 提供明确的停止并删除确认，但 MUST NOT 绕过服务端的活动执行保护。

#### Scenario: 删除已完成 Session
- **WHEN** 用户确认删除一个非运行中的 Session
- **THEN** 服务在有限时间内返回成功，并清理该 Session 的持久化历史、事件、交互、执行和绑定状态
- **AND** 页面仅在收到成功响应后移除该 Session 并选择下一个可用 Session

#### Scenario: 删除运行中的 Session
- **WHEN** 用户确认删除一个仍处于运行状态或存在活动执行声明的 Session
- **THEN** 服务在不等待运行结束的情况下返回 `NEXUM_SESSION_RUN_CONFLICT`
- **AND** 页面停止删除忙碌态、保留 Session，并展示可理解的重试提示或停止活动子 Session 的下一步操作

#### Scenario: 确认停止子 Session 后删除
- **WHEN** 用户确认“停止并删除全部”且父 Session 树中存在活动子 Session
- **THEN** 页面请求停止每个活动子 Session，并等待它们进入终态
- **AND** 页面只有在所有目标子 Session 进入终态后才重试父 Session 删除
- **AND** 页面不得在停止过程或删除请求成功前从列表中移除 Session

#### Scenario: 子 Session 停止失败
- **WHEN** 任一子 Session 的停止请求失败、超时或网络连接中断
- **THEN** 页面停止忙碌态，保留父 Session、子 Session 和删除确认上下文
- **AND** 页面展示 caller-safe 的失败原因，并允许用户重新发起停止并删除

#### Scenario: 删除遇到数据库锁等待
- **WHEN** Session 删除事务在 PostgreSQL 中等待超过允许的锁等待时间
- **THEN** 服务返回 caller-safe 的删除失败或冲突错误，并携带 traceId
- **AND** 页面停止删除忙碌态、保留确认上下文并允许用户再次尝试

#### Scenario: 删除请求失败后恢复
- **WHEN** 删除请求返回网络错误、超时或内部错误
- **THEN** 页面关闭或恢复确认层的处理中状态，保留未删除 Session 和当前选择
- **AND** 页面展示下一步可执行的失败原因，不得静默移除 Session
