/**
 * duplicates 的可信内置 worker 入口（v0.22.0）。
 * 复用 src/index.ts 的 setupDuplicatesPlugin；通过只读 settings 快照 + settings-changed
 * 推送保留 ctx.settings.get()/onChange 对扫描根、阈值、候选上限与清理辖区的实时读取。
 */
import { setupDuplicatesPlugin, type DuplicatesConfig } from './index.ts'

export const name = 'duplicates'
export const version = '1.1.0'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system', 'settings']
export const description = '按「体积 → 头部哈希 → 全量 SHA-256」三级策略找出重复文件（只报告），并校验哈希期间文件稳定性'

export function Config(raw?: Partial<DuplicatesConfig>): DuplicatesConfig {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const minSize = Number(input.minSizeMb)
  const maxCandidates = Number(input.maxCandidates)
  return {
    minSizeMb: Number.isFinite(minSize) && minSize > 0 ? minSize : 0,
    maxCandidates: Number.isFinite(maxCandidates) && maxCandidates > 0 ? Math.round(maxCandidates) : 0,
  }
}

export async function apply(ctx: any, rawConfig?: Partial<DuplicatesConfig>): Promise<void> {
  await setupDuplicatesPlugin(ctx, Config(rawConfig))
}
