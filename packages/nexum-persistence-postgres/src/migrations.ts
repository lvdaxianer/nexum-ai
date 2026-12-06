import { createHash } from "node:crypto"
import type { PostgresDatabase, PostgresTransaction } from "./database.ts"
import { NexumPostgresPersistenceError } from "./errors.ts"

const POSTGRES_MIGRATION_LOCK_ID = 743_812_901
const MIGRATION_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS nexum_schema_migrations (
    version INTEGER PRIMARY KEY,
    checksum TEXT NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`

const INITIAL_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS nexum_session (
    id TEXT PRIMARY KEY,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_message_history (
    session_id TEXT PRIMARY KEY REFERENCES nexum_session(id) ON DELETE CASCADE,
    revision BIGINT NOT NULL DEFAULT 0,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_interaction (
    request_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES nexum_session(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_execution (
    execution_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES nexum_session(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    attempt INTEGER NOT NULL DEFAULT 0,
    claimed_at TIMESTAMPTZ,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_event_sequence (
    session_id TEXT PRIMARY KEY REFERENCES nexum_session(id) ON DELETE CASCADE,
    sequence BIGINT NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_event (
    session_id TEXT NOT NULL REFERENCES nexum_session(id) ON DELETE CASCADE,
    sequence BIGINT NOT NULL,
    event_id TEXT NOT NULL,
    payload JSONB NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (session_id, sequence),
    UNIQUE (event_id)
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_session_tool_binding (
    session_id TEXT NOT NULL REFERENCES nexum_session(id) ON DELETE CASCADE,
    tool_id TEXT NOT NULL,
    revision BIGINT NOT NULL DEFAULT 0,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (session_id, tool_id)
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_session_skill_binding (
    session_id TEXT NOT NULL REFERENCES nexum_session(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL,
    skill_digest TEXT NOT NULL,
    status TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (session_id, skill_id)
  )`,
  `CREATE TABLE IF NOT EXISTS nexum_record (
    namespace TEXT NOT NULL,
    record_key TEXT NOT NULL,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (namespace, record_key)
  )`,
  "CREATE INDEX IF NOT EXISTS nexum_interaction_session_id ON nexum_interaction (session_id)",
  "CREATE INDEX IF NOT EXISTS nexum_execution_session_id ON nexum_execution (session_id)",
  "CREATE INDEX IF NOT EXISTS nexum_event_session_sequence ON nexum_event (session_id, sequence)",
  "CREATE INDEX IF NOT EXISTS nexum_record_namespace ON nexum_record (namespace)",
] as const

const INITIAL_SCHEMA_SQL = INITIAL_SCHEMA_STATEMENTS.join(";\n")
const INITIAL_SCHEMA_CHECKSUM = createHash("sha256").update(INITIAL_SCHEMA_SQL).digest("hex")
const IDEMPOTENCY_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS nexum_idempotency (
    operation TEXT NOT NULL,
    scope TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    status TEXT NOT NULL,
    execution_id TEXT,
    target_session_id TEXT,
    response JSONB,
    error_code TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (operation, scope, idempotency_key)
  );
  CREATE INDEX IF NOT EXISTS nexum_idempotency_scope ON nexum_idempotency (scope)
`
const IDEMPOTENCY_SCHEMA_CHECKSUM = createHash("sha256").update(IDEMPOTENCY_SCHEMA_SQL).digest("hex")
const SUBAGENT_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS nexum_subagent (
    child_session_id TEXT PRIMARY KEY REFERENCES nexum_session(id) ON DELETE CASCADE,
    parent_session_id TEXT NOT NULL REFERENCES nexum_session(id) ON DELETE CASCADE,
    idempotency_key TEXT,
    status TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    payload JSONB NOT NULL
  );
  CREATE INDEX IF NOT EXISTS nexum_subagent_parent_session_id ON nexum_subagent (parent_session_id, updated_at DESC);
  CREATE UNIQUE INDEX IF NOT EXISTS nexum_subagent_parent_idempotency ON nexum_subagent (parent_session_id, idempotency_key) WHERE idempotency_key IS NOT NULL
`
const SUBAGENT_SCHEMA_CHECKSUM = createHash("sha256").update(SUBAGENT_SCHEMA_SQL).digest("hex")

/** 当前适配器支持的 PostgreSQL schema 版本。 */
export const POSTGRES_SCHEMA_VERSION = 3

/** 首版 PostgreSQL schema migration。 */
const POSTGRES_MIGRATIONS = [{
  version: 1,
  checksum: INITIAL_SCHEMA_CHECKSUM,
  sql: INITIAL_SCHEMA_SQL,
}, {
  version: 2,
  checksum: IDEMPOTENCY_SCHEMA_CHECKSUM,
  sql: IDEMPOTENCY_SCHEMA_SQL,
}, {
  version: POSTGRES_SCHEMA_VERSION,
  checksum: SUBAGENT_SCHEMA_CHECKSUM,
  sql: SUBAGENT_SCHEMA_SQL,
}] as const

interface MigrationRow {
  readonly version: number
  readonly checksum: string
}

/**
 * 执行 PostgreSQL schema migration，并拒绝未知或篡改的 schema 版本。
 *
 * @param database - 已完成连接检查的 PostgreSQL 数据库封装
 * @returns migration 全部提交后的完成 Promise
 * @throws NexumPostgresPersistenceError - schema 版本不支持或 migration 失败时抛出
 * @author lvdaxianer@yeah.net
 * @date 2026-12-05
 */
export async function migratePostgresDatabase(database: PostgresDatabase): Promise<void> {
  try {
    await database.transaction(async (sql) => {
      await sql`select pg_advisory_xact_lock(${POSTGRES_MIGRATION_LOCK_ID})`
      await sql.unsafe(MIGRATION_TABLE_SQL)
      const rows = await sql<MigrationRow[]>`select version, checksum from nexum_schema_migrations order by version`
      validateMigrationRows(rows)
      await applyPendingMigrations(sql, rows)
    })
  } catch (error) {
    if (error instanceof NexumPostgresPersistenceError && isSchemaError(error)) throw error
    throw new NexumPostgresPersistenceError("migration_failed", "PostgreSQL migration failed", { cause: error })
  }
}

/** 校验数据库中已记录的版本和 checksum。 */
function validateMigrationRows(rows: readonly MigrationRow[]): void {
  for (const row of rows) {
    const migration = POSTGRES_MIGRATIONS.find((candidate) => candidate.version === row.version)
    if (row.version > POSTGRES_SCHEMA_VERSION || !migration) {
      throw new NexumPostgresPersistenceError("schema_unsupported", `PostgreSQL schema version ${row.version} is newer than supported version ${POSTGRES_SCHEMA_VERSION}`)
    }
    if (migration.checksum !== row.checksum) {
      throw new NexumPostgresPersistenceError("schema_checksum_mismatch", `PostgreSQL schema checksum mismatch at version ${row.version}`)
    }
  }
}

/** 按版本顺序串行提交缺失 migration，保证 schema 只向前升级。 */
async function applyPendingMigrations(sql: PostgresTransaction, rows: readonly MigrationRow[]): Promise<void> {
  const completed = new Set(rows.map((row) => row.version))
  const pending = POSTGRES_MIGRATIONS.filter((migration) => !completed.has(migration.version))
  await pending.reduce(
    (chain, migration) => chain.then(async () => {
      await sql.unsafe(migration.sql)
      await sql`insert into nexum_schema_migrations (version, checksum) values (${migration.version}, ${migration.checksum})`
    }),
    Promise.resolve(),
  )
}

/** 判断错误是否已经是安全的 schema 版本错误。 */
function isSchemaError(error: NexumPostgresPersistenceError): boolean {
  return error.code === "schema_unsupported" || error.code === "schema_checksum_mismatch"
}
