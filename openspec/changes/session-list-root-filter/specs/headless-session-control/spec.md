# Spec Delta

## MODIFIED Requirements

### Requirement: 页面可以管理 Session 生命周期

Headless Service SHALL 提供创建、列出、查询、Fork 和取消 Session 的稳定接口。顶级 Session 列表 SHALL 只返回没有作为子代理 child 的 Session；子 Session 仍 SHALL 保持独立查询和恢复能力，并可从父 Session 的子代理目录打开。

#### Scenario: 创建并选中 Session

- **WHEN** 用户在页面提交一个可读写的工作目录和可选的 `sessionPrompt`
- **THEN** 页面创建 Session、将其设为当前 Session，并显示 `idle` 状态和已保存的提示词

#### Scenario: 列出并切换历史 Session

- **WHEN** 页面请求 Session 列表并选择其中一个顶级 Session
- **THEN** 页面显示该 Session 的目录、状态和 `sessionPrompt`，并重新连接该 Session 的事件流
- **AND** 同一父 Session 的 child 不出现在该顶级列表中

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

#### Scenario: 列出并切换历史顶级 Session

- **WHEN** 页面请求 Session 列表并选择其中一个顶级 Session
- **THEN** 服务返回顶级 Session 的目录、状态和 `sessionPrompt`
- **AND** 同一父 Session 的 child 不出现在该顶级列表中
- **AND** 页面重新连接所选顶级 Session 的事件流

#### Scenario: 子 Session 仍可打开

- **WHEN** 用户从父 Session 的子代理目录选择一个 child Session
- **THEN** 页面可以使用该 child 的稳定 ID 读取其状态、消息和事件
- **AND** child 的历史与父 Session 保持隔离

#### Scenario: 无父子关系的 Session 保持为顶级

- **WHEN** 一个 Session 没有对应的子代理父关系
- **THEN** 该 Session 出现在顶级 Session 列表中
