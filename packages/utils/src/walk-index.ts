/**
 * v0.15.0 增量目录枚举索引。
 *
 * 仅缓存「目录 → 直接子项列表」；每次遍历仍会对每个文件重新 lstat 取最新 size/mtime，
 * 并且只有目录的 mtimeMs + ctimeMs 与缓存一致时才复用列表。
 *
 * 正确性边界：
 * - NTFS / ext4 等目录 mtime 在直接子项增删时更新；若底层文件系统不更新目录 mtime，
 *   可能读到旧列表。因此调用方必须只在允许「按目录 mtime 判断是否新鲜」的扫描中使用；
 * - 不缓存文件 stat、不缓存规则判断、不缓存清理结果；删除/清理始终重新走内核安全链；
 * - 仅在本进程/本次插件生命周期内有效（内存索引），不持久化到磁盘；
 * - 默认最多缓存 4096 个目录，超出时淘汰最旧的一项，避免长期运行占用过多内存。
 */
export interface WalkIndexDirent {
  name: string
  isDirectory: boolean
  isFile: boolean
  isSymbolicLink: boolean
}

export interface WalkIndexDirectory {
  mtimeMs: number
  ctimeMs: number
  dirs: WalkIndexDirent[]
  /** 最近一次命中时间（用于 LRU/写回顺序） */
  touchedAt: number
}

export interface WalkIndexStats {
  hits: number
  misses: number
  invalidations: number
  entries: number
}

export interface WalkIndex {
  dirs: Map<string, WalkIndexDirectory>
  maxDirectories: number
  hits: number
  misses: number
  invalidations: number
}

export function createWalkIndex(maxDirectories = 4096): WalkIndex {
  return { dirs: new Map(), maxDirectories: Math.max(1, Math.trunc(maxDirectories) || 4096), hits: 0, misses: 0, invalidations: 0 }
}

export function walkIndexKey(dir: string): string {
  // Windows 磁盘卷大小写不敏感；统一小写仅在比较键上使用，真实路径仍由调用方保留。
  return dir.replace(/\//g, '\\').toLowerCase()
}

export function touchWalkIndexEntry(index: WalkIndex, key: string, entry: WalkIndexDirectory): void {
  // Map 保持插入顺序：删除后重插即达到简单 LRU 效果。
  index.dirs.delete(key)
  entry.touchedAt = Date.now()
  index.dirs.set(key, entry)
  while (index.dirs.size > index.maxDirectories) {
    const oldest = index.dirs.keys().next().value
    if (oldest === undefined) break
    index.dirs.delete(oldest)
  }
}

export function walkIndexStats(index: WalkIndex): WalkIndexStats {
  return { hits: index.hits, misses: index.misses, invalidations: index.invalidations, entries: index.dirs.size }
}

/** 清空索引（测试或需要强制重新枚举时使用） */
export function clearWalkIndex(index: WalkIndex): void {
  index.dirs.clear()
}
