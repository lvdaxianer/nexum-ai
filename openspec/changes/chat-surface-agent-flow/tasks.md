# Tasks

- [x] 1.1 styles.css：工具卡 5 列网格、状态色、紧凑间距规范、复合行 center 对齐
- [x] 1.2 styles.css：思考行核心动画（✻ spin / 呼吸 blink）+ 推理摘要流式淡入（fadeUp）
- [x] 1.3 styles.css：子代理内联卡（卡片壳 + 状态字符 + 失败着色 + 置顶权限区）
- [x] 1.4 抽屉容器核查：drawer body 为 flex 布局无 grid stretch 问题；定高 grid 容器规范已写入 design.md
- [x] 2.1 chat-surface.tsx：工具/执行项渲染改为状态字符 glyph（◐/✓/✗/✚），失败卡片 danger 着色
- [x] 2.2 chat-surface.tsx：思考行渲染（✻ + 呼吸点 + elapsed 实时秒数 + 推理摘要流式淡入）
- [x] 2.3 chat-surface.tsx：按 runID 分回合渲染，回合头（用户指令摘要 + 统计胶囊 tools/failed/waiting）
- [x] 3.1 chat-surface.tsx：子代理内联卡（卡片壳、状态字符、置顶权限审批 allow/deny、点开进抽屉）
- [x] 3.2 chat-surface.tsx：抽屉生命周期核对（关闭销毁 DOM + 断 SSE、回放页大小 5、增量追加、无手动停止）
- [x] 4.1 i18n.ts：turnStats / turnWaiting 文案（中/英/日）；思考动画统一为 ✻ Thinking 标准形态
- [x] 4.2 chat-surface.tsx：时间线尾部实时状态行 LiveTailIndicator（Thinking / 工具 / 权限三态，防重复渲染）
- [x] 5.1 渲染契约测试更新（chat-styles.test.ts 覆盖卡片/回合头/思考行/权限区契约）
- [x] 5.2 `bun test` 100 pass、根 `bun run check`（lint + 15 包 typecheck）通过
