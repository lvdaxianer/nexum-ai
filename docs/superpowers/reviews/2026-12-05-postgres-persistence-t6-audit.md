# PostgreSQL Persistence T6 审计

- 日期：2026-12-05
- 范围：开发工作台 Runtime 选择和根 `.env` 加载
- 结论：通过

## 验证证据

- `bun run --cwd packages/nexum-test typecheck`：通过。
- 使用本地 `.env` 启动 `packages/nexum-test` 后，`GET /api/nexum/session` 返回空列表。
- 同一时刻 PostgreSQL `nexum_session` 查询为 0 条；旧 SQLite 文件仍保留但不再被开发工作台读取。
- `GET /health/ready` 和 `GET /api/nexum/capabilities` 均已在 PostgreSQL Runtime 下通过。

## 配置边界

- `NEXUM_POSTGRES_URL` 存在或 `NEXUM_PERSISTENCE=postgres` 时使用 `createPostgresRuntime`。
- 未配置 PostgreSQL 时仍使用原有 SQLite 开发 Runtime，保持本地默认行为。
- `dev` 脚本显式加载仓库根目录 `../../.env`；真实密码不进入 Git。
