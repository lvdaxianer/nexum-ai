import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { createPostgresPersistence } from "../src/index.ts"

const databaseUrl = process.env.NEXUM_TEST_POSTGRES_URL
const runLoad = process.env.NEXUM_RUN_POSTGRES_LOAD === "1"

describe("PostgreSQL 50-session load", () => {
  if (!databaseUrl || !runLoad) {
    test("requires NEXUM_TEST_POSTGRES_URL and NEXUM_RUN_POSTGRES_LOAD=1", () => expect(true).toBe(true))
    return
  }

  test("keeps session state isolated under concurrent writes", async () => {
    const persistence = await createPostgresPersistence({ databaseUrl })
    const sessionIDs = Array.from({ length: 50 }, () => `load-${randomUUID()}`)
    const startedAt = performance.now()
    const durations: number[] = []
    try {
      await Promise.all(sessionIDs.map(async (sessionID, index) => {
        const sessionStartedAt = performance.now()
        const timestamp = new Date().toISOString()
        await persistence.sessionStore.save({ sessionID, name: `load-${index}`, directory: `/tmp/load-${index}`, status: "idle", mode: "build", createdAt: timestamp, updatedAt: timestamp })
        await persistence.messageStore.save(sessionID, [{ role: "user", content: `message-${index}` }])
        await persistence.executionStore.claim({ executionID: `${sessionID}-execution`, sessionID, mode: "prompt", maxAttempts: 2 })
        await persistence.interactionStore.save({ requestID: `${sessionID}-request`, sessionID, kind: "permission", action: "tool.execute", resource: `resource-${index}`, status: "pending", createdAt: timestamp, updatedAt: timestamp })
        const sequence = await persistence.eventHub.nextSequence?.(sessionID)
        await persistence.eventHub.publish({ eventID: `${sessionID}-event`, type: "load", sessionID, sequence: sequence ?? 1, data: { index } })
        await persistence.sessionToolBindingStore.replace(sessionID, [{ sessionID, skillID: `skill-${index}`, providerID: "provider", names: ["tool"], skillDigest: `digest-${index}`, revision: 1, status: "active", updatedAt: timestamp }])
        await persistence.sessionSkillBindingStore.replace(sessionID, [{ sessionID, skillID: `skill-${index}`, skillDigest: `digest-${index}`, status: "enabled", updatedAt: timestamp }])
        durations.push(performance.now() - sessionStartedAt)
      }))
      expect((await persistence.sessionStore.list()).filter((session) => sessionIDs.includes(session.sessionID))).toHaveLength(50)
      expect((await persistence.executionStore.list()).filter((record) => sessionIDs.includes(record.sessionID))).toHaveLength(50)
      expect((await persistence.interactionStore.list()).filter((record) => sessionIDs.includes(record.sessionID))).toHaveLength(50)
      expect((await Promise.all(sessionIDs.map((sessionID) => persistence.messageStore.load(sessionID)))).every((messages) => messages.length === 1)).toBe(true)
      expect((await Promise.all(sessionIDs.map((sessionID) => persistence.sessionToolBindingStore.list(sessionID)))).every((bindings) => bindings.length === 1)).toBe(true)
      expect((await Promise.all(sessionIDs.map((sessionID) => persistence.sessionSkillBindingStore.list(sessionID)))).every((bindings) => bindings.length === 1)).toBe(true)
      const sortedDurations = durations.sort((left, right) => left - right)
      const percentile = (ratio: number) => sortedDurations[Math.min(sortedDurations.length - 1, Math.ceil(sortedDurations.length * ratio) - 1)] ?? 0
      process.stdout.write(`PostgreSQL 50-session latency ms: p50=${percentile(0.5).toFixed(2)} p95=${percentile(0.95).toFixed(2)} p99=${percentile(0.99).toFixed(2)} total=${(performance.now() - startedAt).toFixed(2)}\n`)
      expect(percentile(0.5)).toBeLessThan(1_000)
      expect(percentile(0.95)).toBeLessThan(2_000)
      expect(percentile(0.99)).toBeLessThan(3_000)
      expect(performance.now() - startedAt).toBeLessThan(10_000)
    } finally {
      await Promise.all(sessionIDs.map((sessionID) => persistence.atomicDelete?.(sessionID)))
      await persistence.close()
    }
  })
})
