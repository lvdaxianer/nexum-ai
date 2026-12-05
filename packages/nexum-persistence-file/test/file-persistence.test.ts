import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createFilePersistence } from "../src/index.ts"

let dataDirectory: string | undefined

afterEach(async () => {
  if (dataDirectory) await rm(dataDirectory, { recursive: true, force: true })
  dataDirectory = undefined
})

test("文件组合在重启后恢复 Session", async () => {
  dataDirectory = await mkdtemp(join(tmpdir(), "nexum-file-adapter-"))
  const session = {
    sessionID: "session-file",
    name: "file",
    directory: dataDirectory,
    status: "idle" as const,
    mode: "plan" as const,
    sessionPrompt: "文件组合提示词",
    promptProfile: {
      version: "1" as const,
      locale: "en-US" as const,
      displayName: "English",
      outputLanguage: "English",
      reasoningLanguage: "English",
      systemPrompt: "[Language Policy]",
    },
    createdAt: "2026-11-25T00:00:00.000Z",
    updatedAt: "2026-11-25T00:00:00.000Z",
  }

  const first = createFilePersistence({ dataDirectory })
  await first.sessionStore.save(session)
  const second = createFilePersistence({ dataDirectory })

  expect(await second.sessionStore.get(session.sessionID)).toEqual(session)

  await first.localeStore.set("ja-JP")
  const restarted = createFilePersistence({ dataDirectory })
  expect(await restarted.localeStore.get()).toBe("ja-JP")
})

test("文件组合在重启后恢复并清理 Session Skill binding", async () => {
  dataDirectory = await mkdtemp(join(tmpdir(), "nexum-file-skill-binding-"))
  const binding = {
    sessionID: "session-file-a",
    skillID: "skill-a",
    skillDigest: "digest-a",
    status: "enabled" as const,
    updatedAt: "2026-12-05T00:00:00.000Z",
  }
  const first = createFilePersistence({ dataDirectory })

  await first.sessionSkillBindingStore.replace(binding.sessionID, [binding])
  await first.sessionSkillBindingStore.replace("session-file-b", [{ ...binding, sessionID: "session-file-b", skillID: "skill-b" }])

  const restarted = createFilePersistence({ dataDirectory })
  expect(await restarted.sessionSkillBindingStore.list(binding.sessionID)).toEqual([binding])
  expect(await restarted.sessionSkillBindingStore.list("session-file-b")).toMatchObject([{ skillID: "skill-b" }])

  await restarted.sessionSkillBindingStore.replace(binding.sessionID, [{ ...binding, skillID: "skill-c", skillDigest: "digest-c" }])
  expect(await restarted.sessionSkillBindingStore.list(binding.sessionID)).toMatchObject([{ skillID: "skill-c" }])

  await restarted.sessionSkillBindingStore.delete(binding.sessionID)
  const final = createFilePersistence({ dataDirectory })
  expect(await final.sessionSkillBindingStore.list(binding.sessionID)).toEqual([])
  expect(await final.sessionSkillBindingStore.list("session-file-b")).toMatchObject([{ skillID: "skill-b" }])
})
