# ChatSurface 气泡对话式重设计

日期：2026-11-29
状态：已确认（方向 D · 气泡对话式，范围 A · 仅 ChatSurface）

## 背景与目标

当前 ChatSurface 消息区为"白色卡片堆叠"样式：用户消息、Agent 正文、思考面板、工具记录、输入框都是同级白底卡片，视觉上缺乏层次、动效生硬。用户反馈"不好看、不够丝滑"，经效果图对比选定**气泡对话式**方向（聊天 App 感），仅重设计聊天面板（消息流 + 输入框），不动 demo 工作台外壳与任何数据层。

目标：

- 用户消息右侧渐变气泡、Agent 左侧头像 + 气泡，对话感取代卡片堆叠
- 思考与工具记录收缩为紧凑元素，减少视觉噪音
- 全套微动效（入场淡入、流式光标、折叠过渡、hover 浮起）
- light/dark 两套主题等价呈现，全部分辨率（360px 容器到全宽）下两端对齐、不溢出

## 范围

| 包含 | 不包含 |
|------|--------|
| `packages/nexum-chat-surface/src/chat-surface.tsx` 渲染层 | demo 工作台外壳（侧栏、导航） |
| `packages/nexum-chat-surface/src/styles.css` 重写 | 数据层、事件投影、排序逻辑 |
| 契约测试更新 | 协议/服务端 |
| Playwright 四档宽度视觉走查 | |

实现方式：CSS 重写 + 少量 JSX 包装（`ChatItemView` 外套气泡/头像结构），不做组件级重构。

## 设计细节

### 1. 消息流

- **用户消息**：右侧对齐；气泡 `linear-gradient(135deg, #0ea5a0, #0b8a84)` 白字；圆角 16px、右上角 5px；最大宽度 78%；气泡右下小字 `时间 · 状态`。去掉现有通栏白卡片与左侧元信息行。
- **Agent 消息**：左侧 30px 圆形头像（teal 渐变底、白色 "N" 字，`ChatSurface` 品牌字母，暂不做 props 配置）；白色气泡（圆角 16px、左上角 5px、`0 2px 8px rgba(30,40,60,0.06)` 阴影）；正文 Markdown 渲染与字号不变。
- **模型思考（reasoning）**：从展开式面板改为 pill 条（`▸ 模型思考 · N 字 · 用时/时间`），缩进对齐 Agent 气泡（margin-left 40px）；点击展开/收起全文，展开带高度过渡动画；流式中显示 `正在思考 · 已 N 字`。
- **执行类条目**（工具调用/结果、权限请求、补充信息、Skill 激活、上下文压缩等 `execution` kind）：统一为紧凑小条——白底、圆角 9px、`✓/⏳ + 标题 + 右侧状态`，缩进对齐，间距 6px；保留"查看详情"展开。
- 头部（session 标题 + 状态 pill）结构不动，样式随主题微调。

### 2. 输入框（结构保持三段式，仅换皮）

- 卡片：白底、圆角 22px、`0 6px 24px rgba(30,40,60,0.08)` 阴影，悬浮于消息区底部。
- 发送按钮：渐变胶囊（同用户气泡渐变）、白字、阴影、hover 浮起、按下回弹。
- Plan/Build 切换：pill 分段控件（轨道 `#f0f2f6`，选中项白底浮起 + 主色文字）；BUILD 徽章、权限 chip、模型 chip 保持现有行为与窄宽精简规则。
- 窄容器断点（≤480 / ≤360）规则全部保留：控件精简、提示隐藏、顶行折行。

### 3. 配色与主题变量

`styles.css` 顶部变量区新增（light 默认值，dark 覆写）：

- `--nexum-chat-bubble-user`: 用户气泡渐变（light: `#0ea5a0 → #0b8a84`；dark: 深青 `#0f766e → #115e59`）
- `--nexum-chat-bubble-agent`: Agent 气泡底色（light: `#ffffff`；dark: `#12181f`）
- `--nexum-chat-surface-bg`: 消息区背景（light: `#f2f5f9 → #eef1f6` 渐变；dark: `#0b0f14`）
- 阴影两级：`--nexum-chat-shadow-soft`（气泡）、`--nexum-chat-shadow-lift`（composer）
- 文字维持现有三级色变量

dark 主题映射：用户气泡深色渐变 + 白字；Agent 气泡近黑底 `#12181f`、边框 `#1c2531`、文字 `#9aa7b6`；头像渐变同 light。

### 4. 动效

- 消息入场：新追加项淡入 + 上移 10px（0.4s ease both），仅对新增项生效（按 id 判断，避免历史消息重放动画）。
- 流式光标：Agent 气泡 streaming 时尾部闪烁块光标，settled 后淡出移除。
- 思考区展开/收起：grid-rows 或 max-height 过渡（0.25s）。
- hover 统一浮起：可点击条（工具、思考、按钮）translateY(-1px) + 阴影加深。
- 全部动效在 `prefers-reduced-motion: reduce` 下降级为无动画。

### 5. 组件结构

- `ChatItemView` 内按 kind 分派不变；新增气泡包装结构：
  - `user` → `<div class="turn user"><div class="bubble">…</div><div class="meta">…</div></div>`
  - `assistant`/`reasoning`/`execution` → 头像画在 Agent 正文条目上（渐变圆 + 白色 "N"）；思考与工具记录不做头像列，统一缩进 42px 与气泡对齐（≤360px 容器缩进归零）——与确认的效果图 D 一致
- 现有 `orderChatItems` 排序、断点 container query、composer 三段式布局全部保留。

### 6. 测试与验收

- 更新 `responsive-contract.test.ts`：断言新类名（`turn`/`bubble` 等）与断点存在。
- `chat-projection.test.ts` 不涉及（数据层未动），保持全绿。
- Playwright 走查：360 / 520 / 890 / 全宽四档截图，检查两端对齐、无溢出、气泡宽度、输入栏换行。
- 交互回归：发送、@ 建议、文件上传 chip、权限弹窗锚定、拖拽宽度。
