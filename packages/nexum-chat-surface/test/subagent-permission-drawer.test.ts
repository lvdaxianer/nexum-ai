import { expect, test } from "bun:test"

test("子代理 transcript 弹框暴露待审批权限和决定按钮", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const modal = source.slice(source.indexOf("function SubagentTranscriptModal"), source.indexOf("function subagentStatusLabel"))

  expect(modal).toContain("readonly permissions: readonly ChatSubagentPermission[]")
  expect(modal).toContain("readonly onPermission")
  expect(modal).toContain("nexum-chat-subagent-transcript-permission")
  expect(modal).toContain("props.onPermission(item().childSessionID, permission.id")
  expect(modal).toContain('"subagentAllowOnce"')
  expect(modal).toContain('"subagentDeny"')
})

test("transcript 弹框接收当前 child 的权限状态", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const modalUsage = source.slice(source.indexOf("<SubagentTranscriptModal"), source.indexOf("</div>\n    </section>", source.indexOf("<SubagentTranscriptModal")))

  expect(modalUsage).toContain("permissions={subagentPermissions()[subagentLiveTarget()] ?? []}")
  expect(modalUsage).toContain("onPermission={(childSessionID, requestID, decision) => void replySubagentPermission")
})

test("打开子代理详情时刷新当前 child 的待审批权限", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const toggle = source.slice(source.indexOf("function toggleSubagentLive"), source.indexOf("function closeSubagentTranscript"))

  expect(toggle).toContain("loadSubagentPermissions(childSessionID, lifecycle)")
})
