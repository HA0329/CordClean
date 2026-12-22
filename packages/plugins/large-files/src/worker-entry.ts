/**
 * large-files 的可信内置 worker 入口（v0.22.0）。
 *
 * 由 scripts/build-builtin-workers.mjs 打包为 builtin-workers/large-files.mjs。
 * 复用 src/index.ts 的 setupLargeFilesPlugin（进程内回退与 worker 共用同一逻辑）；
 * 通过 NativeWorkerProxy 的只读 settings 快照 + v0.22.0 的 settings-changed 推送，
 * 保留 ctx.settings.get()/onChange 对扫描根、排除规则与阈值的实时读取语义。
 */
import { contributes, setupLargeFilesPlugin, type LargeFilesConfig } from './index.ts'

export const name = 'large-files'
export const version = '2.0.0'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system', 'settings', 'ui']
export const description = '在指定范围内找出最占空间的大文件，并汇总候选、目录/类型分布与较早文件（只报告，不主动删除）'
export { contributes }

export function Config(raw?: Partial<LargeFilesConfig>): LargeFilesConfig {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const threshold = Number(input.thresholdMb)
  const limit = Number(input.limit)
  return {
    thresholdMb: Number.isFinite(threshold) && threshold > 0 ? threshold : 0,
    limit: Number.isFinite(limit) && limit > 0 ? limit : 80,
    excludeSystem: input.excludeSystem !== false,
  }
}

export async function apply(ctx: any, rawConfig?: Partial<LargeFilesConfig>): Promise<void> {
  await setupLargeFilesPlugin(ctx, Config(rawConfig))
}
