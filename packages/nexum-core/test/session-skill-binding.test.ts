import { expect, test } from "bun:test"
import { NEXUM_SESSION_SKILL_BINDING_STATUSES } from "@nexum/core"
import type { NexumSessionSkillBinding, NexumSessionSkillBindingStore } from "@nexum/core"

test("defines Session Skill binding metadata without executable values", async () => {
  const binding: NexumSessionSkillBinding = {
    sessionID: "session-a",
    skillID: "review",
    skillDigest: "digest-review",
    status: "enabled",
    updatedAt: "2026-12-05T00:00:00.000Z",
  }
  const store: NexumSessionSkillBindingStore = {
    async list(sessionID) { return sessionID === binding.sessionID ? [binding] : [] },
    async replace() {},
    async delete() {},
  }

  await expect(store.list("session-a")).resolves.toEqual([binding])
  expect(Object.keys(binding)).toEqual(["sessionID", "skillID", "skillDigest", "status", "updatedAt"])
  expect("execute" in binding).toBe(false)
  expect(NEXUM_SESSION_SKILL_BINDING_STATUSES).toEqual(["enabled", "unavailable"])
})
