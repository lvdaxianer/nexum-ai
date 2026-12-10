import { describe, expect, test } from "bun:test"
import { superviseWorkbench } from "../src/dev-workbench.ts"

describe("dev workbench supervisor", () => {
  test("restarts the UI process without stopping the runtime after an unexpected exit", async () => {
    let spawnCount = 0
    let secondProcessExited = false

    await superviseWorkbench({
      spawn: () => {
        spawnCount += 1
        return {
          exited: spawnCount === 1 ? Promise.resolve(143) : Promise.resolve(0).then(() => {
            secondProcessExited = true
            return 0
          }),
          kill: () => undefined,
        }
      },
      delay: async () => undefined,
      shouldStop: () => secondProcessExited,
      restartDelayMs: 1,
    })

    expect(spawnCount).toBe(2)
  })
})
