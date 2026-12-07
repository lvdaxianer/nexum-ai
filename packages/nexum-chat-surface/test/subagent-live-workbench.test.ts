import { expect, test } from "bun:test"

test("子代理实时工作台复用主 Agent 层级并提供滚动恢复入口", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const drawer = source.slice(source.indexOf("function SubagentLiveDrawer"), source.indexOf("/** 实时消息尾巴"))
  const liveTail = source.slice(source.indexOf("function SubagentLiveTail"), source.indexOf("function subagentLiveIcon"))

  expect(drawer).toContain("subagentLiveActivity")
  expect(drawer).toContain("taskPreview")
  expect(drawer).toContain("props.entries")
  expect(drawer).toContain("subagentOpenFull")
  expect(liveTail).toContain("onScroll")
  expect(liveTail).toContain("subagentNewActivity")
  expect(liveTail).toContain("scrollToBottom")
})

test("子代理实时工作台保留权限区和完整会话入口", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const drawer = source.slice(source.indexOf("function SubagentLiveDrawer"), source.indexOf("/** 实时消息尾巴"))

  expect(drawer).toContain("nexum-chat-subagent-permission")
  expect(drawer).toContain("nexum-chat-subagent-live-footer")
  expect(drawer).toContain("onOpenFull")
})
