import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const styles = readFileSync(resolve(import.meta.dir, "../src/styles.css"), "utf8")

describe("reasoning width", () => {
  test("uses the message content track for main and subagent reasoning", () => {
    expect(styles).toContain(".nexum-chat-reasoning {\n  width: 100%;\n  max-width: none;")
    expect(styles).toContain(".nexum-chat-subagent-transcript-entry .nexum-chat-reasoning {\n  width: 100%;\n  max-width: none;")
  })
})
