import { createPostgresRuntime, createSqliteRuntime } from "@nexum/application"
import { startNexumServer } from "@nexum/server"
import { resolve } from "node:path"

const dataDirectory = process.env.NEXUM_TEST_DATA_DIR ?? resolve(import.meta.dir, "../.nexum-test")
const workbenchDirectory = resolve(import.meta.dir, "..")
const UI_PORT = 11111
const UI_ORIGINS = [`http://127.0.0.1:${UI_PORT}`, `http://localhost:${UI_PORT}`]
const runtime = process.env.NEXUM_PERSISTENCE === "postgres" || process.env.NEXUM_POSTGRES_URL
  ? await createPostgresRuntime({ databaseUrl: process.env.NEXUM_POSTGRES_URL })
  : await createSqliteRuntime({ databasePath: resolve(dataDirectory, "nexum.db") })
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
