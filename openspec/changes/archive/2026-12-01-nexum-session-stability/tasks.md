# Tasks

## 1. Core 生命周期与关联上下文

- [x] 1.1 扩展 Protocol/Core 的 execution context、稳定错误码和事件数据类型，并先为 timeout/cancel/disconnect 分类编写失败测试；验证 Core focused tests 先失败后通过。
- [x] 1.2 实现 run 整体 timeout、cancel 幂等和一次性终态结算，发布 canonical lifecycle 与兼容 settled 事件；验证正常 prompt、run timeout、执行中 cancel、重复 cancel、已结束 Session cancel 测试。
- [x] 1.3 实现 runtime 当前 coding loop 的受控替换，使 prompt、cancel、codingLoop 使用同一实例；验证 loop replacement 回归测试。
- [x] 1.4 在 Core 事件发布路径传播 requestId、traceId、sessionId、workflowId，并生成稳定 failure fingerprint；验证关联字段和相同失败 fingerprint 测试。

## 2. Workflow Tool catalog 隔离

- [x] 2.1 为显式 workflow catalog 定义版本、Tool ID、模式和上下文注入入口，先添加 DIX-only catalog 的失败测试；验证默认模式兼容旧 global + Session Tool 合并。
- [x] 2.2 将 catalog snapshot 和执行白名单改为按 Session/run 隔离，拒绝未声明 Host Tool，发布安全 catalog 审计事件；验证 DIX-only 不暴露或调用 shell/read/write/edit，以及并发 Session 隔离测试。

## 3. SSE Server/Client 传输恢复

- [x] 3.1 为 Server SSE 增加连接建立、heartbeat、重连、断开和终态结构化事件，并在异常关闭时保留稳定 transport/session 错误；验证 server SSE lifecycle 测试。
- [x] 3.2 为 Client requestEvents 增加 Last-Event-ID/sequence 恢复、有限重连、指数退避、最大重连时间和事件去重；验证首次断开重连成功、完成 Tool 不重复、重连耗尽返回 `NEXUM_TRANSPORT_ERROR`。
- [x] 3.3 将 Server 请求边界的 requestId、traceId、workflowId 传入 run，并对 timeout/cancel/disconnect/transport 返回稳定公共错误；验证 HTTP prompt/cancel/SSE 集成测试。

## 4. 安全日志与回归覆盖

- [x] 4.1 为 run/session/tool 日志增加安全摘要字段和 failure fingerprint，确认不输出 token、cookie、Authorization、完整 body 或脚本正文；验证日志边界测试和静态审查。
- [x] 4.2 补齐 12 项验收测试并运行各 Nexum package 的单元/集成测试；验证所有 focused tests、`bun run check` 和 OpenSpec 规格覆盖。

## Workflow follow-up

- 在实现、代码审查、每项任务审计和集成分支验证通过后，运行 OpenSpec verify 并归档变更。
- 若 public Protocol 或 Server HttpApi 发生变化，确认仓库实际生成入口并按项目规则执行 Client 生成，不直接修改生成文件。
- 只读运行 weave-agent agent-server 测试（若环境可用），不修改 weave-agent 文件。
