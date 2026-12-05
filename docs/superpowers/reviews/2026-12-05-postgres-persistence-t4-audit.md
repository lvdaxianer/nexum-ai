# PostgreSQL Persistence T4 审计

- 日期：2026-12-05
- 范围：Application Runtime 组合、Server 自动选择、环境变量模板和 public exports
- 结论：通过

## 验证证据

- `NEXUM_TEST_POSTGRES_URL=... bun run --cwd packages/nexum-persistence-postgres test`：composition 与全部已有 PostgreSQL 测试通过。
- `NEXUM_TEST_POSTGRES_URL=... bun run --cwd packages/nexum-application test -- test/postgres-runtime.test.ts`：1 pass。
- `bun run check`：15 个 workspace typecheck 全部通过，lint 通过。
- `bun run --cwd packages/nexum-persistence-postgres typecheck`、`bun run --cwd packages/nexum-application typecheck`、`bun run --cwd packages/nexum-server typecheck`：通过。
- `git diff --check`：通过。

## 运行行为

- `NEXUM_POSTGRES_URL` 存在时，Server 自动选择 PostgreSQL Runtime；`NEXUM_PERSISTENCE=postgres` 可显式选择。
- 未设置 PostgreSQL 配置时保持原有 File Runtime，不改变默认行为。
- PostgreSQL Runtime 启动时先连接、迁移、加载事件历史和孤儿化 pending Interaction；关闭时先关闭 Runtime，再关闭连接池。
- `.env.example` 只包含 `CHANGE_ME` 占位符，`.env` 和 `.env.local` 仍被忽略；测试和提交中未写入用户提供的真实密码。
