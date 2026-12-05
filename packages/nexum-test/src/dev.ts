import { createPostgresRuntime, createSqliteRuntime } from "@nexum/application"
import type { ContextCompactionPort, ModelMessage } from "@nexum/core"
import { startNexumServer } from "@nexum/server"
import { resolve } from "node:path"

const dataDirectory = process.env.NEXUM_TEST_DATA_DIR ?? resolve(import.meta.dir, "../.nexum-test")
const workbenchDirectory = resolve(import.meta.dir, "..")
const UI_PORT = 11111
const UI_ORIGINS = [`http://127.0.0.1:${UI_PORT}`, `http://localhost:${UI_PORT}`]
const compactionThreshold = Number(process.env.NEXUM_TEST_COMPACTION_THRESHOLD ?? 0) || undefined
const contextCompaction: ContextCompactionPort | undefined = compactionThreshold
  ? {
      estimate: estimateCompactionTokens,
      async compact(input) {
        return {
          summary: `Load-test context compacted ${input.messages.length} messages.`,
          recentMessages: input.messages.slice(-input.keepRecent),
          context: [],
        }
      },
    }
  : undefined
const runtime = process.env.NEXUM_PERSISTENCE === "postgres" || process.env.NEXUM_POSTGRES_URL
  ? await createPostgresRuntime({ databaseUrl: process.env.NEXUM_POSTGRES_URL, contextCompaction, compactionThreshold, compactionKeepRecent: 4 })
  : await createSqliteRuntime({ databasePath: resolve(dataDirectory, "nexum.db"), contextCompaction, compactionThreshold, compactionKeepRecent: 4 })
const server = await startNexumServer({
  port: 4097,
  runtime,
  corsOrigins: UI_ORIGINS,
})
const workbench = Bun.spawn(["bun", "run", "dev:ui", "--", "--host", "127.0.0.1", "--port", String(UI_PORT)], {
  cwd: workbenchDirectory,
  env: process.env,
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
})

let stopping = false
const stop = async (): Promise<void> => {
  if (stopping) return
  stopping = true
  workbench.kill()
  await workbench.exited
  await server.stop(true)
  await runtime.close()
}

process.once("SIGINT", () => void stop())
process.once("SIGTERM", () => void stop())

await workbench.exited
await stop()

function estimateCompactionTokens(messages: readonly ModelMessage[]): number {
  return messages.reduce((total, message) => total + Math.ceil(String(message.content ?? "").length / 4), 0)
}
