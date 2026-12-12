# 剪贴板图片粘贴 T1 任务审计

## 任务边界

- 范围：`packages/nexum-chat-surface` 的剪贴板图片转换、composer paste 入口及对应测试。
- 不在范围：服务端接口、协议、SDK、依赖升级、多图队列、拖拽和图片编辑。
- REST API 文档：不适用，本任务没有新增或修改 Controller/API route。

## 验收核对

- [x] 支持 PNG、JPEG、GIF、WebP，并为无名或扩展名不合法的图片生成 MIME 对应文件名。
- [x] 纯文字粘贴保持浏览器默认行为；图文剪贴板同时保留文字并创建图片附件。
- [x] 非图片剪贴板内容不会创建附件；不支持图片进入现有类型错误路径。
- [x] 现有大小限制、解析中 busy、防重复、失败保留、重试、移除和发送后清理链路保持复用。
- [x] 没有新增公开 API、协议字段、服务端上传接口或运行时依赖。

## Gate 证据

- RED：新增测试在缺少 `createClipboardImageFile` 和 `onPaste` 时按预期失败。
- GREEN：`packages/nexum-chat-surface` 全包 `bun test` 通过 118 项，类型检查通过。
- broader verification：根目录 `bun run check` 通过，lint 和 16 个 package typecheck 全部成功。
- OpenSpec：`openspec validate clipboard-image-paste --strict` 通过。
- 代码质量：`git diff --check` 通过；新增方法使用中文多行 JSDoc；未引入日志、远程调用、敏感数据或未使用依赖。
- 前端交互：使用现有 native composer/file attachment primitive；paste 不阻止文本默认行为；解析期间忽略重复 paste；失败使用既有 `role=alert`、保留附件和 retry 状态。

## 结论

任务边界、OpenSpec 验收标准、实现 diff、focused/broader verification 和适用领域规范一致，未发现未解决问题，per-task audit 通过。
