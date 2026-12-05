import { expect, test } from "bun:test"
import { createMemoryPersistence } from "../src/index.ts"

test("内存组合在实例之间保持隔离", async () => {
  const first = createMemoryPersistence()
  const second = createMemoryPersistence()
  const session = {
    sessionID: "session-memory",
    name: "memory",
    directory: "/tmp/memory",
    status: "idle" as const,
    mode: "build" as const,
    sessionPrompt: "内存提示词",
    createdAt: "2026-11-25T00:00:00.000Z",
    updatedAt: "2026-11-25T00:00:00.000Z",
  }

  await first.sessionStore.save(session)

  expect(await second.sessionStore.get(session.sessionID)).toBeUndefined()
  expect(await first.sessionStore.get(session.sessionID)).toEqual(session)

  await first.localeStore.set("en-US")
  expect(await first.localeStore.get()).toBe("en-US")
  expect(await second.localeStore.get()).toBe("zh-CN")
})

test("内存组合隔离并替换 Session Skill binding", async () => {
  const first = createMemoryPersistence()
  const second = createMemoryPersistence()
  const binding = {
    sessionID: "session-memory",
    skillID: "skill-a",
    skillDigest: "digest-a",
    status: "enabled" as const,
    updatedAt: "2026-12-05T00:00:00.000Z",
  }

  await first.sessionSkillBindingStore.replace(binding.sessionID, [binding])

  expect(await first.sessionSkillBindingStore.list(binding.sessionID)).toEqual([binding])
  expect(await second.sessionSkillBindingStore.list(binding.sessionID)).toEqual([])

  await first.sessionSkillBindingStore.replace(binding.sessionID, [{ ...binding, skillID: "skill-b", skillDigest: "digest-b" }])
  expect(await first.sessionSkillBindingStore.list(binding.sessionID)).toMatchObject([{ skillID: "skill-b" }])

  await first.sessionSkillBindingStore.delete(binding.sessionID)
  expect(await first.sessionSkillBindingStore.list(binding.sessionID)).toEqual([])
})
