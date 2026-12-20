/**
 * 内置 bundle patch 解析与用户 overlay（v0.32.0）。
 *
 * 层顺序：官方声明层 `BUILTIN_BUNDLE_PATCH`（编译进 manifest.ts）→ 数据目录下可选的
 * `bundle.patch.json` 用户层。只接受受信任内置插件行；config 整块替换；无 YAML/!!js。
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  parseBundlePatchDocument,
  resolveBundlePatchLayers,
  type BundlePatchDocument,
  type ResolvedBundleRow,
} from '@cordclean/shared'
import { BUILTIN_BUNDLE_PATCH, BUILTIN_MANIFEST } from '../../manifest.ts'
import type { PluginManifestEntry } from './plugins.ts'

export const BUNDLE_PATCH_OVERLAY_FILE = 'bundle.patch.json'

export interface BuiltinBundlePatchResult {
  manifest: PluginManifestEntry[]
  rows: ResolvedBundleRow[]
  layers: BundlePatchDocument[]
  warnings: string[]
  errors: string[]
}

/** 把解析后的 bundle rows 映射回受信 PluginManifestEntry（只改默认启用与 config）。 */
export function applyBundlePatchRows(
  base: readonly PluginManifestEntry[],
  rows: readonly ResolvedBundleRow[],
): PluginManifestEntry[] {
  const byId = new Map(rows.map((row) => [row.id, row]))
  return base.map((entry) => {
    const row = byId.get(entry.id)
    if (!row) return entry
    return {
      ...entry,
      defaultEnabled: !row.disabled,
      ...(row.config ? { bundleConfig: row.config } : {}),
    }
  })
}

async function readOverlay(dataDir: string): Promise<{ entries?: BundlePatchDocument; warning?: string }> {
  const file = path.join(dataDir, BUNDLE_PATCH_OVERLAY_FILE)
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    return { warning: `无法读取用户 bundle patch（${BUNDLE_PATCH_OVERLAY_FILE}）：${(error as Error).message}，已忽略` }
  }
  if (Buffer.byteLength(text, 'utf8') > 128 * 1024) {
    return { warning: `用户 bundle patch 超过 128 KiB，已忽略` }
  }
  const parsed = parseBundlePatchDocument(text)
  if (!parsed.ok || !parsed.entries) {
    return { warning: `用户 bundle patch 无效，已忽略：${parsed.errors.join('；')}` }
  }
  return { entries: parsed.entries }
}

/**
 * 解析内置 bundle 的有效 manifest（官方层 + 可选用户层）。
 * 任何用户层错误只产生 warning/error 文本并使用仍可解析的基础层，不会让应用启动失败。
 */
export async function resolveBuiltinBundleManifest(dataDir: string): Promise<BuiltinBundlePatchResult> {
  const warnings: string[] = []
  const layers: BundlePatchDocument[] = [BUILTIN_BUNDLE_PATCH]
  const overlay = await readOverlay(dataDir)
  if (overlay.warning) warnings.push(overlay.warning)
  if (overlay.entries) layers.push(overlay.entries)
  const resolution = resolveBundlePatchLayers(
    BUILTIN_MANIFEST.map((plugin) => ({ id: plugin.id, packageName: packageNameOf(plugin) })),
    layers,
  )
  // 官方层已由生成器校验；运行期通常只可能出现用户层错误（未知行 id 等）。
  const errors = resolution.errors
  return {
    manifest: applyBundlePatchRows(BUILTIN_MANIFEST, resolution.rows),
    rows: resolution.rows,
    layers,
    warnings,
    errors,
  }
}

/** 受信内置清单的行 name 以插件包名表达（packageName 不直接存在于运行期 entry，按命名约定推导）。 */
function packageNameOf(entry: PluginManifestEntry): string {
  const packageName = (entry as PluginManifestEntry & { packageName?: string }).packageName
  return packageName ?? `@cordclean/plugin-${entry.id}`
}
