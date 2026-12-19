/**
 * empty-dirs 的可信内置 worker 入口（v0.22.0）。
 * 复用 src/index.ts 的 setupEmptyDirsPlugin；通过只读 settings 快照 + settings-changed
 * 推送保留 ctx.settings.get()/onChange 对扫描根、排除规则与清理辖区的实时读取。
 */
import { setupEmptyDirsPlugin, type EmptyDirsConfig } from './index.ts'

export const name = 'empty-dirs'
export const version = '1.0.0'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system', 'settings']
export const description = '找出并删除没有任何文件的空文件夹，扫描范围可在设置中自定义'

export function Config(raw?: Partial<EmptyDirsConfig>): EmptyDirsConfig {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const depth = Number(input.maxDepth)
  const limit = Number(input.limit)
  return {
    maxDepth: Number.isFinite(depth) ? Math.min(32, Math.max(1, Math.round(depth))) : 8,
    limit: Number.isFinite(limit) ? Math.min(50_000, Math.max(1, Math.round(limit))) : 3000,
  }
}

export async function apply(ctx: any, rawConfig?: Partial<EmptyDirsConfig>): Promise<void> {
  await setupEmptyDirsPlugin(ctx, Config(rawConfig))
}
