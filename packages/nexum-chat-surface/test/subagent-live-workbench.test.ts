import { expect, test } from "bun:test"

test("子代理弹框展示完整 transcript 并提供滚动恢复入口", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const modal = source.slice(source.indexOf("function SubagentTranscriptModal"), source.indexOf("function subagentStatusLabel"))

  expect(modal).toContain("nexum-chat-subagent-transcript-readonly")
  expect(modal).toContain("props.items")
  expect(modal).toContain('role="dialog"')
  expect(modal).toContain('aria-modal="true"')
  expect(modal).toContain("onScroll")
  expect(modal).toContain("subagentNewActivity")
})

test("子代理弹框保留权限决定区", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const modal = source.slice(source.indexOf("function SubagentTranscriptModal"), source.indexOf("function subagentStatusLabel"))

  expect(modal).toContain("nexum-chat-subagent-transcript-permissions")
  expect(modal).toContain("onPermission")
  expect(modal).toContain('"subagentAllowOnce"')
  expect(modal).toContain('"subagentDeny"')
})

test("右侧子代理列表使用选中态打开 transcript", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const rail = source.slice(source.indexOf("function SubagentRail"), source.indexOf("function SubagentTranscriptModal"))

  expect(rail).toContain("onToggleLive")
  expect(rail).toContain("nexum-chat-subagent-rail-item")
  expect(rail).toContain('"is-active"')
})

test("子代理列表不会为每个 child 预先建立长期事件流", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const loadSubagents = source.slice(source.indexOf("async function loadSubagents"), source.indexOf("async function loadSubagentPermissions"))
  const openSubagent = source.slice(source.indexOf("async function openSubagent"), source.indexOf("async function loadSubagentTranscript"))
  const parentSubagentBranch = source.slice(source.indexOf("if (isSubagentEvent(event))"), source.indexOf("if (event.type === \"run.usage\")"))

  expect(loadSubagents).not.toContain("connectSubagentEvents")
  expect(openSubagent).not.toContain("connectSubagentEvents")
  expect(parentSubagentBranch).not.toContain("connectSubagentEvents")
})

test("子代理权限和工具状态会同步到右侧列表", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const rail = source.slice(source.indexOf("function SubagentRail"), source.indexOf("function SubagentTranscriptModal"))
  const permissionBranch = source.slice(source.indexOf('if (event.type === "subagent.permission.requested"'), source.indexOf('if (isSubagentResultReadyEvent(event))'))
  const childStream = source.slice(source.indexOf("async function connectSubagentEvents"), source.indexOf("async function connectEvents"))

  expect(source).toContain('updateSubagentActivityState(childSessionID, "waiting_permission")')
  expect(permissionBranch).toContain('updateSubagentActivityState(childSessionID, "active")')
  expect(childStream).toContain("updateSubagentActivityState(childSessionID, childActivityStateFromEvent(event.type))")
  expect(rail).toContain("readonly permissions: Readonly<Record<string, readonly ChatSubagentPermission[]>>")
  expect(rail).toContain("props.permissions[item.childSessionID]")
})
