/**
 * 大文件扫描 2.0 的只读洞察聚合（纯函数，可独立单测）。
 *
 * 扫描过程中在 Top-N 堆之外额外累计：最大目录、文件类型、最大文件、文件年龄分布与总占用。
 * 扫描结束后通过声明式 UI resolver 提供给概览「插件卡片」；数据只保留在当前 worker 内存中，
 * 重载/重启后回到「尚未扫描」，不写磁盘、不联网。
 */
import path from 'node:path'
import { formatBytes, formatTime } from '@cordclean/shared'
import { isSubPath } from '@cordclean/utils'

export interface LargeFileCandidate {
  path: string
  size: number
  mtimeMs: number
}

export interface LargeFilesBucket {
  label: string
  bytes: number
  count: number
}

export interface LargeFilesInsight {
  scannedAt: number
  roots: string[]
  threshold: number
  traversed: number
  hits: number
  reported: number
  totalBytes: number
  excluded: number
  elapsedMs: number
  truncated: boolean
  errors: number
  topDirectories: LargeFilesBucket[]
  topExtensions: LargeFilesBucket[]
  topFile?: { name: string; size: number; directory: string }
  oldCount: number
  oldBytes: number
  recentCount: number
  recentBytes: number
}

export interface LargeFilesInsightFinish {
  scannedAt: number
  threshold: number
  traversed: number
  reported: number
  excluded: number
  elapsedMs: number
  truncated: boolean
  errors: number
}

interface MutableBucket {
  label: string
  bytes: number
  count: number
}

const DAY_MS = 86_400_000
const RECENT_DAYS = 30
const OLD_DAYS = 365

function directoryLabel(roots: readonly string[], directory: string): string {
  let matchedRoot = ''
  for (const root of roots) {
    if (isSubPath(root, directory) && root.length > matchedRoot.length) matchedRoot = root
  }
  if (!matchedRoot) return path.basename(directory) || directory
  const relative = path.relative(matchedRoot, directory).replace(/\//g, '\\')
  if (!relative || relative === '.') return path.basename(matchedRoot) || matchedRoot
  return relative.split('\\').filter(Boolean).slice(-2).join('\\')
}

function extensionLabel(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase()
  return extension && extension.length <= 20 ? extension : '无扩展名'
}

function addBucket(map: Map<string, MutableBucket>, key: string, label: string, size: number): void {
  const current = map.get(key)
  if (current) {
    current.bytes += size
    current.count++
  } else {
    map.set(key, { label, bytes: size, count: 1 })
  }
}

function sortedBuckets(map: Map<string, MutableBucket>, limit: number): LargeFilesBucket[] {
  return [...map.entries()]
    .map(([key, bucket]) => ({ ...bucket, key }))
    .sort((a, b) => b.bytes - a.bytes || b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, limit)
    .map(({ key: _key, ...bucket }) => bucket)
}

export interface LargeFilesInsightBuilder {
  add(file: LargeFileCandidate): void
  finish(meta: LargeFilesInsightFinish): LargeFilesInsight
}

/**
 * 创建一个扫描洞察累加器。目录按扫描根相对路径（最多末两级）聚合；扩展名小写聚合；
 * 「较早」= 修改时间超过 365 天，「近期」= 30 天内（mtime 不可用时不计入年龄分布）。
 */
export function createLargeFilesInsightBuilder(roots: readonly string[], now = Date.now()): LargeFilesInsightBuilder {
  const directoryBuckets = new Map<string, MutableBucket>()
  const extensionBuckets = new Map<string, MutableBucket>()
  let hits = 0
  let totalBytes = 0
  let topFile: LargeFilesInsight['topFile']
  let oldCount = 0
  let oldBytes = 0
  let recentCount = 0
  let recentBytes = 0

  return {
    add(file) {
      const size = Number.isFinite(file.size) && file.size > 0 ? file.size : 0
      hits++
      totalBytes += size
      const directory = path.dirname(file.path)
      const directoryKey = directory.toLowerCase()
      addBucket(directoryBuckets, directoryKey, directoryLabel(roots, directory), size)
      const extension = extensionLabel(file.path)
      addBucket(extensionBuckets, extension, extension, size)
      if (!topFile || size > topFile.size) {
        topFile = {
          name: path.basename(file.path),
          size,
          directory: directoryLabel(roots, directory),
        }
      }
      const mtimeMs = Number(file.mtimeMs)
      if (Number.isFinite(mtimeMs) && mtimeMs > 0) {
        const age = now - mtimeMs
        if (age >= OLD_DAYS * DAY_MS) {
          oldCount++
          oldBytes += size
        } else if (age <= RECENT_DAYS * DAY_MS) {
          recentCount++
          recentBytes += size
        }
      }
    },
    finish(meta) {
      return {
        scannedAt: meta.scannedAt,
        roots: [...roots],
        threshold: meta.threshold,
        traversed: meta.traversed,
        hits,
        reported: meta.reported,
        totalBytes,
        excluded: meta.excluded,
        elapsedMs: meta.elapsedMs,
        truncated: meta.truncated,
        errors: meta.errors,
        topDirectories: sortedBuckets(directoryBuckets, 3),
        topExtensions: sortedBuckets(extensionBuckets, 3),
        ...(topFile ? { topFile } : {}),
        oldCount,
        oldBytes,
        recentCount,
        recentBytes,
      }
    },
  }
}

/** 概览 metric 卡片：显示候选数量 + 总占用；尚未扫描时显示可读占位。 */
export function buildLargeFilesCountView(insight?: LargeFilesInsight): { value: number; text: string } {
  if (!insight) return { value: 0, text: '尚未扫描' }
  return { value: insight.hits, text: `${insight.hits} 个 · ${formatBytes(insight.totalBytes)}` }
}

/** 概览 list 卡片：最近一次扫描的占用焦点（最多 6 行，满足 list 最多 8 行的宿主限制）。 */
export function buildLargeFilesFocusView(insight?: LargeFilesInsight): { items: string[] } {
  if (!insight) {
    return { items: ['尚未运行大文件扫描', '在「扫描与清理」中勾选「大文件」开始分析'] }
  }
  const items: string[] = []
  if (insight.hits === 0) {
    items.push(`未发现 ≥ ${formatBytes(insight.threshold)} 的大文件`)
  } else {
    for (const bucket of insight.topDirectories.slice(0, 2)) {
      items.push(`目录：${bucket.label} · ${formatBytes(bucket.bytes)}（${bucket.count} 个）`)
    }
    const extension = insight.topExtensions[0]
    if (extension) items.push(`类型：${extension.label} · ${formatBytes(extension.bytes)}（${extension.count} 个）`)
    if (insight.topFile) {
      items.push(`最大：${insight.topFile.name} · ${formatBytes(insight.topFile.size)}（${insight.topFile.directory}）`)
    }
    if (insight.oldCount > 0) {
      items.push(`较早：超过 1 年 · ${insight.oldCount} 个 / ${formatBytes(insight.oldBytes)}`)
    } else if (insight.recentCount > 0) {
      items.push(`近期：30 天内 · ${insight.recentCount} 个 / ${formatBytes(insight.recentBytes)}`)
    }
  }
  const status = insight.truncated
    ? '达到条目上限'
    : insight.errors > 0
      ? `${insight.errors} 个扫描提示`
      : '完整'
  items.push(`扫描：${formatTime(insight.scannedAt)} · 遍历 ${insight.traversed} 项 · ${status}`)
  const scope = insight.roots.map((root) => path.basename(root) || root).slice(0, 3).join('、')
  items.push(`范围：${scope}${insight.roots.length > 3 ? ' 等' : ''} · 阈值 ${formatBytes(insight.threshold)}`)
  return { items: items.slice(0, 8) }
}
