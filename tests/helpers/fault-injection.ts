/**
 * 49.2 故障注入测试工具（仅测试代码，不进入生产内核）。
 *
 * 设计原则：
 * - 故障点必须显式命名，测试负责把它绑定到真实的对象方法上；
 * - 注入只通过边界对象（executor/quarantine/worker/installer）发生，
 *   不在生产代码里留 `if (process.env.TEST_FAULT)` 后门；
 * - 所有故障消费次数、触发次数都可断言，避免“测试其实没触发故障”；
 * - restoreAll() 必须在 finally/afterEach 中调用，保证测试之间隔离。
 */
import { vi, type MockInstance } from 'vitest'

type FaultKind = 'error' | 'delay'

interface FaultRule {
  kind: FaultKind
  remaining: number
  error?: Error
  ms?: number
}

export class FaultInjector {
  private rules = new Map<string, FaultRule[]>()
  private fired = new Map<string, number>()
  private spies: MockInstance[] = []

  /** 下一次/前 N 次触发该故障点抛指定错误。 */
  fail(point: string, error: Error | string, times = 1): this {
    const list = this.rules.get(point) ?? []
    list.push({ kind: 'error', remaining: times, error: typeof error === 'string' ? new Error(error) : error })
    this.rules.set(point, list)
    return this
  }

  /** 下一次/前 N 次触发该故障点时延迟（仅 wrapAsync）。 */
  delay(point: string, ms: number, times = 1): this {
    const list = this.rules.get(point) ?? []
    list.push({ kind: 'delay', remaining: times, ms })
    this.rules.set(point, list)
    return this
  }

  /** 触发次数（用于断言故障确实发生，而不是被静默吞掉）。 */
  firedCount(point: string): number {
    return this.fired.get(point) ?? 0
  }

  /** 包住异步方法；故障在调用原方法之前触发。 */
  wrapAsync<T extends object, K extends keyof T>(target: T, method: K, point: string): this {
    const original = target[method] as unknown as (...args: unknown[]) => Promise<unknown>
    const spy = vi.spyOn(target as object, method as never).mockImplementation((async (...args: unknown[]) => {
      await this.fire(point)
      return original.apply(target, args)
    }) as never) as unknown as MockInstance
    this.spies.push(spy)
    return this
  }

  /** 包住同步方法；仅支持 error 故障（延迟没有意义）。 */
  wrapSync<T extends object, K extends keyof T>(target: T, method: K, point: string): this {
    const original = target[method] as unknown as (...args: unknown[]) => unknown
    const spy = vi.spyOn(target as object, method as never).mockImplementation(((...args: unknown[]) => {
      const rule = this.consume(point)
      if (rule?.kind === 'delay') {
        throw new Error(`同步故障点 ${point} 不支持 delay；请使用 wrapAsync`)
      }
      if (rule?.kind === 'error') throw rule.error
      return original.apply(target, args)
    }) as never) as unknown as MockInstance
    this.spies.push(spy)
    return this
  }

  restoreAll(): void {
    for (const spy of this.spies.splice(0)) spy.mockRestore()
    this.rules.clear()
    this.fired.clear()
  }

  private consume(point: string): FaultRule | undefined {
    const list = this.rules.get(point)
    const rule = list?.find((item) => item.remaining > 0)
    if (!rule) return undefined
    rule.remaining -= 1
    this.fired.set(point, this.firedCount(point) + 1)
    return rule
  }

  private async fire(point: string): Promise<void> {
    const rule = this.consume(point)
    if (!rule) return
    if (rule.kind === 'delay') {
      await new Promise((resolve) => setTimeout(resolve, rule.ms ?? 0))
      return
    }
    throw rule.error ?? new Error(`注入故障：${point}`)
  }
}

/** 故障场景矩阵的测试声明（让覆盖范围可审查，而不是散落在注释里）。 */
export const FAULT_SCENARIO_MATRIX = [
  '清理中进程崩溃 → 日志会话标记 interrupted，不确定项不自动重放',
  '隔离区写入失败 → 原文件保留、失败如实计数',
  '磁盘空间不足 → 安全中止、不删除原文件',
  '插件无限循环 → worker 超时终止，不拖垮宿主',
  '插件进程崩溃 → 仅返回错误，宿主继续运行',
  'RPC/票据重复提交 → 重放拒绝、幂等',
  '用户配置损坏 → 备份后回退默认，不阻塞启动',
  '插件安装中断 → staging 清理，不留下半安装',
  '文件被外部替换 → 执行前复核拒绝',
  '权限复核异常 → fail-closed，原文件保留',
] as const
