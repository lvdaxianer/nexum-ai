import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import type { RuntimeEvent, SessionRecord, NexumSessionSkillBinding, NexumSessionToolBinding } from "@nexum/core"
import { createPostgresDatabase } from "../src/database.ts"
import { atomicDeletePostgresSession } from "../src/delete.ts"
import { createPostgresEventHub } from "../src/events.ts"
import { migratePostgresDatabase } from "../src/migrations.ts"
import { createPostgresSessionSkillBindingStore } from "../src/session-skill-binding-store.ts"
import { createPostgresSessionToolBindingStore } from "../src/session-tool-binding-store.ts"
import { createPostgresSessionStore } from "../src/stores.ts"

const testDatabaseUrl = process.env.NEXUM_TEST_POSTGRES_URL

describe("PostgreSQL event and binding stores", () => {
  if (!testDatabaseUrl) {
    test("requires NEXUM_TEST_POSTGRES_URL for event tests", () => expect(testDatabaseUrl).toBeUndefined())
    return
  }

  test("allocates sequences, replays events, and replaces bindings", async () => {
    const database = await createPostgresDatabase({ databaseUrl: testDatabaseUrl })
    const sessionID = `event-${randomUUID()}`
    const session: SessionRecord = { sessionID, name: "event test", directory: "/tmp", status: "idle", mode: "build", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    try {
      await migratePostgresDatabase(database)
      await createPostgresSessionStore(database).save(session)
      const eventHub = createPostgresEventHub(database)
      await eventHub.ready?.()
      const sequences = await Promise.all([eventHub.nextSequence(sessionID), eventHub.nextSequence(sessionID)])
      expect(sequences.sort()).toEqual([1, 2])
      const event: RuntimeEvent = { eventID: randomUUID(), type: "test", sessionID, sequence: 1, data: { ok: true } }
      await eventHub.publish(event)
      await eventHub.publish(event)
      expect(eventHub.lastSequence(sessionID)).toBe(1)
      const replayed = eventHub.subscribe(sessionID, { afterSequence: 0 })[Symbol.asyncIterator]()
      expect((await replayed.next()).value).toEqual(event)
      await replayed.return?.()

      const toolBinding: NexumSessionToolBinding = { sessionID, skillID: "skill", providerID: "provider", names: ["tool"], skillDigest: "sha256:test", revision: 1, status: "active", updatedAt: new Date().toISOString() }
      const skillBinding: NexumSessionSkillBinding = { sessionID, skillID: "skill", skillDigest: "sha256:test", status: "enabled", updatedAt: new Date().toISOString() }
      const toolStore = createPostgresSessionToolBindingStore(database)
      const skillStore = createPostgresSessionSkillBindingStore(database)
      await toolStore.replace(sessionID, [toolBinding])
      await skillStore.replace(sessionID, [skillBinding])
      expect(await toolStore.list(sessionID)).toEqual([toolBinding])
      expect(await skillStore.list(sessionID)).toEqual([skillBinding])
      await atomicDeletePostgresSession(database, sessionID)
      expect(await createPostgresSessionStore(database).get(sessionID)).toBeUndefined()
    } finally {
      await database.query((sql) => sql`delete from nexum_session where id = ${sessionID}`)
      await database.close()
    }
  })
})
