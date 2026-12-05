import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { createPostgresDatabase } from "../src/database.ts"
import { migratePostgresDatabase, POSTGRES_SCHEMA_VERSION } from "../src/migrations.ts"

const testDatabaseUrl = process.env.NEXUM_TEST_POSTGRES_URL

describe("PostgreSQL migrations", () => {
  if (!testDatabaseUrl) {
    test("requires NEXUM_TEST_POSTGRES_URL for database migration tests", () => {
      expect(testDatabaseUrl).toBeUndefined()
    })
    return
  }

  test("initializes the schema and remains repeatable", async () => {
    const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })
    const recordKey = `migration-${randomUUID()}`

    try {
      await migratePostgresDatabase(database)
      await database.query((sql) => sql`insert into nexum_record (namespace, record_key, payload) values ('migration-test', ${recordKey}, ${sql.json({ preserved: true })})`)
      await migratePostgresDatabase(database)

      const [migration] = await database.query((sql) => sql`select version from nexum_schema_migrations where version = ${POSTGRES_SCHEMA_VERSION}`)
      const [record] = await database.query((sql) => sql`select payload from nexum_record where namespace = 'migration-test' and record_key = ${recordKey}`)

      expect(migration?.version).toBe(POSTGRES_SCHEMA_VERSION)
      expect(record?.payload).toEqual({ preserved: true })
    } finally {
      await database.query((sql) => sql`delete from nexum_record where namespace = 'migration-test' and record_key = ${recordKey}`)
      await database.close()
    }
  })

  test("rejects a schema version newer than the adapter", async () => {
    const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })
    const futureVersion = POSTGRES_SCHEMA_VERSION + 1000

    try {
      await migratePostgresDatabase(database)
      await database.query((sql) => sql`insert into nexum_schema_migrations (version, checksum) values (${futureVersion}, 'future')`)

      await expect(migratePostgresDatabase(database)).rejects.toMatchObject({
        code: "schema_unsupported",
        name: "NexumPostgresPersistenceError",
      })
    } finally {
      await database.query((sql) => sql`delete from nexum_schema_migrations where version = ${futureVersion}`)
      await database.close()
    }
  })

  test("rejects a changed checksum for a supported schema version", async () => {
    const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })
    let originalChecksum: string | undefined

    try {
      await migratePostgresDatabase(database)
      const [migration] = await database.query((sql) => sql`select checksum from nexum_schema_migrations where version = ${POSTGRES_SCHEMA_VERSION}`)
      originalChecksum = migration?.checksum
      if (!originalChecksum) throw new Error("migration checksum is missing")
      await database.query((sql) => sql`update nexum_schema_migrations set checksum = 'changed' where version = ${POSTGRES_SCHEMA_VERSION}`)

      await expect(migratePostgresDatabase(database)).rejects.toMatchObject({
        code: "schema_checksum_mismatch",
        name: "NexumPostgresPersistenceError",
      })
    } finally {
      if (originalChecksum) {
        const checksum = originalChecksum
        await database.query((sql) => sql`update nexum_schema_migrations set checksum = ${checksum} where version = ${POSTGRES_SCHEMA_VERSION}`)
      }
      await database.close()
    }
  })
})
