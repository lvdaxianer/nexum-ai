import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import type { NexumInteractionRecord, NexumExecutionRecord, NexumSubagentEntry, SessionRecord } from "@nexum/core"
import { createPostgresDatabase } from "../src/database.ts"
import { migratePostgresDatabase } from "../src/migrations.ts"
import {
  createPostgresExecutionStore,
  createPostgresInteractionStore,
  createPostgresMessageStore,
  createPostgresSessionStore,
  createPostgresSubagentStore,
} from "../src/stores.ts"

const testDatabaseUrl = process.env.NEXUM_TEST_POSTGRES_URL

describe("PostgreSQL core stores", () => {
  if (!testDatabaseUrl) {
    test("requires NEXUM_TEST_POSTGRES_URL for store tests", () => {
      expect(testDatabaseUrl).toBeUndefined()
    })
    return
  }

  test("persists isolated sessions, messages, interactions, and executions", async () => {
    const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })
    const sessionID = `store-${randomUUID()}`
    const executionID = `execution-${randomUUID()}`
    const session: SessionRecord = {
      sessionID,
      name: "PostgreSQL store test",
      directory: "/tmp/nexum-postgres-store-test",
      status: "idle",
      mode: "build",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const interaction: NexumInteractionRecord = {
      requestID: `request-${randomUUID()}`,
      sessionID,
      kind: "permission",
      action: "tool.execute",
      resource: "fixture-resource",
      status: "pending",
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    }

    try {
      await migratePostgresDatabase(database)
      const sessionStore = createPostgresSessionStore(database)
      const messageStore = createPostgresMessageStore(database)
      const interactionStore = await createPostgresInteractionStore(database)
      const executionStore = createPostgresExecutionStore(database)
      const subagentStore = createPostgresSubagentStore(database)

      await sessionStore.save(session)
      expect(await sessionStore.get(sessionID)).toEqual(session)

      const messages = [{ role: "user", content: "hello" }] as const
      await messageStore.save(sessionID, messages)
      expect(await messageStore.load(sessionID)).toEqual(messages)

      await interactionStore.save(interaction)
      const restartedInteractionStore = await createPostgresInteractionStore(database)
      expect((await restartedInteractionStore.get(interaction.requestID))?.status).toBe("recovery_required")
      await restartedInteractionStore.save({ ...interaction, status: "orphaned", updatedAt: new Date().toISOString() })
      expect((await interactionStore.list()).filter((item) => item.requestID === interaction.requestID)).toHaveLength(1)
      expect((await interactionStore.get(interaction.requestID))?.status).toBe("orphaned")

      const claims = await Promise.all([
        executionStore.claim({ executionID, sessionID, mode: "prompt", maxAttempts: 3 }),
        executionStore.claim({ executionID, sessionID, mode: "prompt", maxAttempts: 3 }),
      ])
      expect(claims.map((item) => item.attempt).sort()).toEqual([1, 2])
      const settled = await executionStore.settle(executionID, "completed")
      expect(settled.status).toBe("completed")
      expect((await executionStore.get(executionID))?.status).toBe("completed")

      const subagent: NexumSubagentEntry = {
        parentSessionID: sessionID,
        childSessionID: `${sessionID}-child`,
        name: "researcher",
        mode: "continuable",
        status: "running",
        depth: 1,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        idempotencyKey: "activation_001",
      }
      const childSession: SessionRecord = { ...session, sessionID: subagent.childSessionID }
      await sessionStore.save(childSession)
      await subagentStore.save(subagent)
      expect(await subagentStore.getByIdempotency(sessionID, "activation_001")).toEqual(subagent)
      expect(await subagentStore.list(sessionID)).toEqual([subagent])
      expect(await subagentStore.listChildSessionIDs()).toContain(subagent.childSessionID)
      await subagentStore.update(subagent.childSessionID, { ...subagent, status: "completed" })
      expect((await subagentStore.get(subagent.childSessionID))?.status).toBe("completed")
    } finally {
      await database.query((sql) => sql`delete from nexum_session where id = ${`${sessionID}-child`}`)
      await database.query((sql) => sql`delete from nexum_session where id = ${sessionID}`)
      await database.close()
    }
  })
})
