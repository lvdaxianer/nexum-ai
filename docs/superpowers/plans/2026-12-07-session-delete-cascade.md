# Session Delete Cascade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 删除 PostgreSQL 父 Session 时原子清理其子 Session，避免页面刷新后残留记录重新出现。

**Architecture:** 在 PostgreSQL persistence 的单事务删除边界内收集父子 Session ID，先检查运行保护，再按集合清理所有带 Session 外键或无外键记录。Core、Server 和 Client 的公共接口保持不变，工作目录继续由用户管理。

**Tech Stack:** TypeScript、Bun、PostgreSQL、postgres.js、Bun Test、OpenSpec。

---

### Task 1: PostgreSQL 父子删除回归测试

**Files:**
- Modify: `packages/nexum-persistence-postgres/test/delete.test.ts`

- [x] **Step 1: Write the failing test**

在真实 PostgreSQL 测试中创建一个父 Session、一个子 Session、对应 `nexum_subagent` 目录和一条无关 Session；调用 `atomicDeletePostgresSession(parentID)`，断言父子 Session 都不存在且无关 Session 仍存在。

- [x] **Step 2: Run test to verify it fails**

Run: `NEXUM_TEST_POSTGRES_URL="$NEXUM_POSTGRES_URL" bun test test/delete.test.ts`

Expected: 新增测试失败，因为当前删除只删除父 `nexum_session` 行，子 Session 仍可读取。

### Task 2: 实现事务级父子 Session 删除

**Files:**
- Modify: `packages/nexum-persistence-postgres/src/delete.ts`

- [x] **Step 1: Implement the minimal code**

在现有事务中使用 `WITH RECURSIVE` 从 `nexum_subagent` 收集目标 Session 的全部后代，使用参数化数组清理 `nexum_record`、binding、event、execution、interaction、subagent 和 `nexum_session`；在删除前锁定并检查活动执行声明，确保运行保护不会发生部分删除。

- [x] **Step 2: Run the focused test**

Run: `NEXUM_TEST_POSTGRES_URL="$NEXUM_POSTGRES_URL" bun test test/delete.test.ts`

Expected: PASS，父子 Session 和关联持久化数据删除，无关 Session 保留。

### Task 3: 验证运行保护与项目质量

**Files:**
- Modify: `packages/nexum-persistence-postgres/test/delete.test.ts`
- Modify: `openspec/changes/session-delete-cascade/tasks.md`

- [x] **Step 1: Add and run the running-child rollback test**

创建活动执行声明后尝试删除父 Session，断言操作失败且父子 Session 都仍存在。

Run: `NEXUM_TEST_POSTGRES_URL="$NEXUM_POSTGRES_URL" bun test test/delete.test.ts`

- [x] **Step 2: Run package verification**

Run: `bun run typecheck` from `packages/nexum-persistence-postgres`; then `bun run check` from the repository root.

Expected: 受影响包测试和类型检查通过；根目录检查无新增错误。

- [x] **Step 3: Run change verification and diff checks**

Run: `openspec validate session-delete-cascade --strict`; `git diff --check`.

Expected: OpenSpec validation and whitespace checks pass.

### Task 4: Review, commit, and integrate

**Files:**
- Review all files changed by Tasks 1–3.

- [x] **Step 1: Run the implementation audit**

核对每个 OpenSpec 场景、TDD RED/GREEN 证据、后端可靠性清单、代码审查规范和删除事务边界。

- [ ] **Step 2: Commit the task**

```bash
git add packages/nexum-persistence-postgres/src/delete.ts packages/nexum-persistence-postgres/test/delete.test.ts openspec/changes/session-delete-cascade docs/superpowers/specs/2026-12-07-session-delete-cascade-design.md docs/superpowers/plans/2026-12-07-session-delete-cascade.md
git commit -m "$(cat <<'EOF'
🐛 fix(persistence): 修复父子 Session 删除后残留

删除父 Session 时同步清理其子 Session 及关联持久化状态，避免页面刷新后重新显示已删除的运行记录。

Refs: OpenSpec session-delete-cascade task T1
EOF
)"
```

- [ ] **Step 3: Merge into `develop` only after the original checkout is clean**

原 checkout 当前有未提交改动，不能直接合并；完成验证后保留 task worktree 和分支，待集成 checkout 清洁时再执行 merge。
