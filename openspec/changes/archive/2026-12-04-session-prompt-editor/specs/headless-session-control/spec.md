# Spec Delta

## ADDED Requirements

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
