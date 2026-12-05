import { expect, test } from "bun:test"
import type { NexumSkillRegistry, PermissionPort } from "@nexum/core"
import { createInMemorySessionSkillBindingStore } from "@nexum/persistence"
import { createNexumSessionSkillRuntime } from "../src/session-skill-runtime.ts"

function registryFor(status: "ready" | "invalid" = "ready", digest = "digest-review"): NexumSkillRegistry {
  const skill = {
    id: "review",
    name: "review",
    description: "review skill",
    digest,
    fileCount: 1,
    files: ["SKILL.md"],
    status,
    diagnostics: [],
    read: async () => "# Review",
  } as const
  return {
    async list() { return [skill] },
    async get(id) { return id === skill.id ? skill : undefined },
    async register() { return skill },
    async refresh() {},
    async unregister() {},
    async remove() {},
  }
}

test("隔离 Session Skill binding 并通过 skill.use 权限启用", async () => {
  const requests: string[] = []
  const permission: PermissionPort = {
    async evaluate(request) {
      requests.push(`${request.sessionID}:${request.action}:${request.resource}`)
      return "allow"
    },
  }
  const runtime = createNexumSessionSkillRuntime({
    registry: registryFor(),
    store: createInMemorySessionSkillBindingStore(),
    permission,
  })

  await runtime.enable("session-a", "review")

  expect(await runtime.list("session-a")).toMatchObject([{ skillID: "review", status: "enabled", skillDigest: "digest-review" }])
  expect(await runtime.list("session-b")).toEqual([])
  expect(requests).toEqual(["session-a:skill.use:review"])

  await runtime.disable("session-a", "review")
  expect(await runtime.list("session-a")).toEqual([])
})

test("reconciles Skill digest and marks missing or invalid Skills unavailable", async () => {
  const store = createInMemorySessionSkillBindingStore()
  let registry = registryFor()
  const runtime = createNexumSessionSkillRuntime({
    registry: {
      async list() { return registry.list() },
      async get(id) { return registry.get(id) },
      async register() { return registry.register("") },
      async refresh() { return registry.refresh() },
      async unregister() { return registry.unregister("") },
      async remove() { return registry.remove("") },
    },
    store,
    permission: { async evaluate() { return "allow" } },
  })

  await store.replace("session-a", [{ sessionID: "session-a", skillID: "review", skillDigest: "old-digest", status: "enabled", updatedAt: "2026-12-05T00:00:00.000Z" }])
  expect(await runtime.reconcile("session-a")).toMatchObject([{ skillID: "review", skillDigest: "digest-review", status: "enabled" }])

  registry = registryFor("invalid", "digest-invalid")
  expect(await runtime.reconcile("session-a")).toMatchObject([{ skillID: "review", skillDigest: "digest-review", status: "unavailable" }])
})
