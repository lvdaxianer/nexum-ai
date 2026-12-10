const DEFAULT_RESTART_DELAY_MS = 250

/** 可被开发工作台监管器控制的 UI 子进程边界。 */
export interface WorkbenchProcess {
  readonly exited: Promise<number>
  readonly kill: () => void
}

/** 开发工作台监管器的依赖注入配置。 */
export interface WorkbenchSupervisorOptions {
  readonly spawn: () => WorkbenchProcess
  readonly delay: (milliseconds: number) => Promise<void>
  readonly shouldStop: () => boolean
  readonly restartDelayMs?: number
}

/**
 * 监管 UI 子进程，避免 UI 重启导致 Runtime 和持久化层被关闭。
 *
 * @param options - 子进程创建、延迟和停止判断依赖
 * @returns 监管循环完成后的 Promise
 * @author lvdaxianer@yeah.net
 */
export async function superviseWorkbench(options: WorkbenchSupervisorOptions): Promise<void> {
  const restartDelayMs = options.restartDelayMs ?? DEFAULT_RESTART_DELAY_MS
  while (!options.shouldStop()) {
    const workbench = options.spawn()
    await workbench.exited
    if (options.shouldStop()) return
    await options.delay(restartDelayMs)
  }
}
