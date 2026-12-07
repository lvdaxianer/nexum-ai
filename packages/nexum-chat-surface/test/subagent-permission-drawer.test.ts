import { expect, test } from "bun:test"

test("宽屏子代理抽屉暴露待审批权限和决定按钮", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const drawer = source.slice(source.indexOf("function SubagentLiveDrawer"), source.indexOf("/** 实时消息尾巴"))

  expect(drawer).toContain("readonly permissions: readonly ChatSubagentPermission[]")
  expect(drawer).toContain("readonly onPermission")
  expect(drawer).toContain("nexum-chat-subagent-permission")
  expect(drawer).toContain("props.onPermission(item().childSessionID, permission.id")
  expect(drawer).toContain('"subagentAllowOnce"')
  expect(drawer).toContain('"subagentAllowAlways"')
  expect(drawer).toContain('"subagentDeny"')
  expect(drawer).toContain("readonly onPermissionRetry")
  expect(drawer).toContain("props.onPermissionRetry(item().childSessionID)")
  expect(drawer).toContain('chatSurfaceText(props.locale, "retry")')
})

test("宽屏抽屉接收当前 child 的权限状态和审批错误", async () => {
  const source = await Bun.file(`${import.meta.dir}/../src/chat-surface.tsx`).text()
  const drawerUsage = source.slice(source.indexOf("<SubagentLiveDrawer"), source.indexOf("</div>\n    </section>", source.indexOf("<SubagentLiveDrawer")))

  expect(drawerUsage).toContain("permissions={subagentPermissions()[subagentLiveTarget()] ?? []}")
  expect(drawerUsage).toContain("permissionError={subagentPermissionErrors()[subagentLiveTarget()] ?? \"\"}")
  expect(drawerUsage).toContain("onPermission={(childSessionID, requestID, decision) => void replySubagentPermission")
  expect(drawerUsage).toContain("onPermissionRetry={(childSessionID) => void loadSubagentPermissions(childSessionID, lifecycle)}")
})
