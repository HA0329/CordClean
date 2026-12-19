/**
 * 执行器（`ctx.executor`）：系统里**唯一的删除入口**。
 *
 * 只接受 `CleanTicket`（补偿链签发），执行前逐项复核；按令牌里的模式
 * 分别走回收站 / 隔离区 / 永久删除，并做**诚实计量**：
 * - `freedBytes`：真正从磁盘上消失的字节（永久删除、清空）；
 * - `recycledBytes`：进了回收站的字节（占着空间，需清空回收站才释放）；
 * - `quarantinedBytes`：进了隔离区的字节（可恢复）；
 * - `vanished`：执行前发现目标已不存在（不虚报释放量）。
 */
import { lstat, readdir, rmdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { Service, type Context } from 'cordis'
import type { CleanItemChildResult, CleanItemResult } from '@cordclean/shared'
import { compactSqlite, deletePath, describeDeleteError, isSubPath, mapLimit, normalizePath, pathKey, queryRestartManagerFiles, toLongPath, windowsDeleteFileByHandle } from '@cordclean/utils'
import type { RestartManagerResult } from '@cordclean/utils'
import type { QuarantineSession } from './quarantine.ts'
import { isCleanTicket, type CleanTicket, type CleanTicketChild, type CleanTicketItem } from './compensate.ts'
import { protectedComponentName } from './path-policy.ts'

export interface ExecuteOptions {
  signal?: AbortSignal
  session?: QuarantineSession
  dryRun?: boolean
  onItem?(result: CleanItemResult): void
  /** 执行器在开始时一次性批量查询的 Restart Manager 状态，供逐项复核复用。 */
  restartManager?: Map<string, RestartManagerResult>
}

/**
 * 内部维护路径的删除理由（受控通道，非用户数据辖区）。
 *
 * 这些路径被路径策略保护或不属于清理辖区，不能走补偿链；但也不允许插件
 * 直接 `fs.unlink`：统一经 `ExecutorService.deleteInternal()` 按 reason 校验前缀后删除。
 */
export type InternalDeleteReason =
  | 'recycle-bin'
  | 'startup-entry'
  | 'quarantine'
  | 'logs'
  | 'log-file'
  | 'plugin-staging'
  | 'plugin-package'
  | 'generated-plugins'
  | 'mover-source'

export interface InternalDeleteResult {
  ok: boolean
  bytes: number
  error?: string
}

export interface ExecuteOutcome {
  results: CleanItemResult[]
  freedBytes: number
  recycledBytes: number
  quarantinedBytes: number
  vanished: number
  skipped: number
  failed: number
  /** 用户在执行中取消；已执行的部分仍会如实返回 */
  cancelled: boolean
}

/** 目录预检结果：只拦“连顶层目录都读不了”的情况 */
export type PreflightResult = { ok: true; entries: number } | { ok: false; path: string; message: string }

export interface SmartClearResult {
  bytes: number
  skippedLinks: number
  skippedBusy: number
  skippedUnknown: number
  failed: string[]
  cancelled: boolean
  children: CleanItemChildResult[]
}

type RestartManagerQuery = (
  paths: readonly string[],
  options?: { timeoutMs?: number; signal?: AbortSignal },
) => Promise<Map<string, RestartManagerResult>>

function restartManagerKey(value: string): string {
  return normalizePath(value).replace(/\/+$/, '').replace(/\\+$/, '').toLowerCase()
}

function smartClearFsPath(value: string): string {
  return process.platform === 'win32' ? toLongPath(value) : value
}

/**
 * 非 Windows 平台同样严格执行票据冻结的子项清单。
 * 不能使用 clearDirectory() 的实时递归枚举：签发票据后新出现的文件没有删除授权。
 */
async function clearDirectoryFromManifest(
  target: string,
  options: { manifest: readonly CleanTicketChild[]; rootIdentity?: { dev?: number; ino?: number }; signal?: AbortSignal },
): Promise<SmartClearResult> {
  const outcome: SmartClearResult = { bytes: 0, skippedLinks: 0, skippedBusy: 0, skippedUnknown: 0, failed: [], cancelled: false, children: [] }
  const root = await lstat(target).catch(() => undefined)
  if (!root?.isDirectory() || root.isSymbolicLink()
    || (options.rootIdentity?.dev !== undefined && root.dev !== options.rootIdentity.dev)
    || (options.rootIdentity?.ino !== undefined && root.ino !== options.rootIdentity.ino)) {
    outcome.failed.push(target)
    return outcome
  }
  const ordered = [...options.manifest].sort((a, b) => {
    if (a.kind === 'directory' && b.kind !== 'directory') return 1
    if (a.kind !== 'directory' && b.kind === 'directory') return -1
    return b.path.length - a.path.length
  })
  for (const child of ordered) {
    if (options.signal?.aborted) { outcome.cancelled = true; break }
    if (!isSubPath(target, child.path) || pathKey(target) === pathKey(child.path)) {
      outcome.failed.push(child.path)
      outcome.children.push({ path: child.path, kind: child.kind, status: 'failed', bytes: 0, reason: '票据子项路径越界' })
      continue
    }
    if (child.kind === 'link') {
      outcome.skippedLinks++
      outcome.children.push({ path: child.path, kind: 'link', status: 'preserved-link', bytes: 0, reason: '符号链接不在删除授权范围内' })
      continue
    }
    if (child.kind === 'unsupported') {
      outcome.failed.push(child.path)
      outcome.children.push({ path: child.path, kind: 'unsupported', status: 'failed', bytes: 0, reason: '非普通文件系统对象' })
      continue
    }
    const info = await lstat(child.path).catch(() => undefined)
    const expectedDirectory = child.kind === 'directory'
    if (!info || info.isSymbolicLink() || (expectedDirectory ? !info.isDirectory() : !info.isFile())
      || (child.dev !== undefined && info.dev !== child.dev)
      || (child.ino !== undefined && info.ino !== child.ino)
      || (child.kind === 'file' && info.size !== child.size)
      || (child.mtimeMs > 0 && Math.abs(info.mtimeMs - child.mtimeMs) > 2000)) {
      outcome.failed.push(child.path)
      outcome.children.push({ path: child.path, kind: child.kind, status: 'failed', bytes: 0, reason: '子项已消失、类型/身份/内容变化，拒绝删除' })
      continue
    }
    try {
      if (expectedDirectory) await rmdir(child.path)
      else {
        const removed = await deletePath(child.path, { recursive: false, retries: 1 })
        outcome.bytes += removed.bytes
      }
      outcome.children.push({ path: child.path, kind: child.kind, status: 'deleted', bytes: expectedDirectory ? 0 : child.size })
    } catch (error) {
      outcome.failed.push(child.path)
      outcome.children.push({ path: child.path, kind: child.kind, status: 'failed', bytes: 0, reason: describeDeleteError(error) })
    }
  }
  return outcome
}

/**
 * Windows 目录智能部分清理：
 * - 只递归枚举普通目录，不跟随符号链接/联接点；
 * - 每批文件在删除前通过 Restart Manager 查询，busy/unknown 一律保留；
 * - 删除前再次 lstat，文件身份元数据变化则跳过；
 * - 只尝试 rmdir 空子目录，不递归删除目录，避免连带删除被跳过的文件；
 * - 根目录始终保留，符合 action=clear 语义。
 *
 * query 参数用于测试注入；生产调用使用 Windows 原生 Restart Manager 包装器。
 */
export async function clearDirectoryWithRestartManager(
  target: string,
  options: { retries?: number; signal?: AbortSignal; batchSize?: number; manifest?: readonly CleanTicketChild[]; rootIdentity?: { dev?: number; ino?: number } } = {},
  query: RestartManagerQuery = queryRestartManagerFiles,
): Promise<SmartClearResult> {
  const outcome: SmartClearResult = {
    bytes: 0,
    skippedLinks: 0,
    skippedBusy: 0,
    skippedUnknown: 0,
    failed: [],
    cancelled: false,
    children: [],
  }
  const rootInfo = await lstat(smartClearFsPath(target)).catch(() => undefined)
  if (!rootInfo?.isDirectory() || rootInfo.isSymbolicLink()
    || (options.rootIdentity?.dev !== undefined && rootInfo.dev !== options.rootIdentity.dev)
    || (options.rootIdentity?.ino !== undefined && rootInfo.ino !== options.rootIdentity.ino)) {
    outcome.failed.push(target)
    return outcome
  }

  const directories: Array<{ path: string; size: number; mtimeMs: number; dev?: number; ino?: number }> = [
    { path: target, size: rootInfo.size, mtimeMs: rootInfo.mtimeMs, dev: rootInfo.dev, ino: rootInfo.ino },
  ]
  const files: Array<{ path: string; size: number; mtimeMs: number; dev?: number; ino?: number }> = []
  const rootManifest: CleanTicketChild = { path: target, kind: 'directory', size: rootInfo.size, mtimeMs: rootInfo.mtimeMs, dev: options.rootIdentity?.dev ?? rootInfo.dev, ino: options.rootIdentity?.ino ?? rootInfo.ino }
  const links: CleanTicketChild[] = []
  const unsupported: CleanTicketChild[] = []
  const authorizedPaths = new Set<string>()
  const directoryIdentity = new Map<string, CleanTicketChild>([[pathKey(target), rootManifest]])

  if (options.manifest) {
    // 生产执行只处理签发时冻结的子项清单；新建文件不会因为“执行时刚好在目录里”获得授权。
    for (const child of options.manifest) {
      authorizedPaths.add(pathKey(child.path))
      if (!isSubPath(target, child.path) || pathKey(child.path) === pathKey(target)) {
        outcome.failed.push(child.path)
        outcome.children.push({ path: child.path, kind: child.kind, status: 'failed', bytes: 0, reason: '票据子项路径越界或指向根目录' })
        continue
      }
      if (child.kind === 'file') files.push(child)
      else if (child.kind === 'directory') { directories.push(child); directoryIdentity.set(pathKey(child.path), child) }
      else if (child.kind === 'link') links.push(child)
      else unsupported.push(child)
    }
  } else {
    // 仅供独立单元测试/兼容调用；正式票据执行必须传入签发时 manifest。
    const stack = [target]
    while (stack.length) {
      if (options.signal?.aborted) {
        outcome.cancelled = true
        return outcome
      }
      const directory = stack.pop()!
      let entries
      try {
        entries = await readdir(smartClearFsPath(directory), { withFileTypes: true })
      } catch {
        outcome.failed.push(directory)
        continue
      }
      for (const entry of entries) {
        const childPath = path.join(directory, entry.name)
        const info = await lstat(smartClearFsPath(childPath)).catch(() => undefined)
        if (!info) {
          outcome.failed.push(childPath)
          continue
        }
        const child: CleanTicketChild = {
          path: childPath,
          kind: info.isSymbolicLink() ? 'link' : info.isDirectory() ? 'directory' : info.isFile() ? 'file' : 'unsupported',
          size: info.size,
          mtimeMs: info.mtimeMs,
          dev: info.dev,
          ino: info.ino,
        }
        authorizedPaths.add(pathKey(childPath))
        if (child.kind === 'link') links.push(child)
        else if (child.kind === 'directory') { directories.push(child); directoryIdentity.set(pathKey(child.path), child); stack.push(childPath) }
        else if (child.kind === 'file') files.push(child)
        else unsupported.push(child)
      }
    }
  }

  for (const link of links) {
    outcome.skippedLinks++
    outcome.children.push({ path: link.path, kind: 'link', status: 'preserved-link', bytes: 0, reason: '符号链接/联接点不在本轮删除授权范围内' })
  }
  for (const child of unsupported) {
    outcome.failed.push(child.path)
    outcome.children.push({ path: child.path, kind: 'unsupported', status: 'failed', bytes: 0, reason: '非普通文件系统对象，不执行删除' })
  }

  // 每批一次 PowerShell 调用；路径通过临时文件传入，单批可安全覆盖数千文件。
  const batchSize = Math.max(1, Math.min(8192, Math.floor(options.batchSize ?? 8192)))
  for (let offset = 0; offset < files.length; offset += batchSize) {
    if (options.signal?.aborted) {
      outcome.cancelled = true
      break
    }
    const batch = files.slice(offset, offset + batchSize)
    let states: Map<string, RestartManagerResult>
    try {
      states = await query(batch.map((file) => file.path), { timeoutMs: 120_000, signal: options.signal })
    } catch {
      states = new Map()
    }
    if (options.signal?.aborted) {
      outcome.cancelled = true
      break
    }
    for (const file of batch) {
      if (options.signal?.aborted) {
        outcome.cancelled = true
        break
      }
      const rm = states.get(restartManagerKey(file.path))
      if (rm?.state === 'busy') {
        outcome.skippedBusy++
        outcome.children.push({ path: file.path, kind: 'file', status: 'busy', bytes: 0, reason: 'Restart Manager 检测到文件占用', processNames: (rm.processes ?? []).map((proc) => proc.appName || `PID ${proc.pid}`).filter(Boolean).slice(0, 8) })
        continue
      }
      if (rm?.state !== 'clear') {
        outcome.skippedUnknown++
        outcome.children.push({ path: file.path, kind: 'file', status: 'unknown', bytes: 0, reason: rm?.error ?? 'Restart Manager 未返回可确认的 clear 状态' })
        continue
      }
      // 根目录及每一级父目录必须仍是普通目录；清单之外的新项目不会被处理。
      let parent = target
      let ancestorsSafe = true
      const relativeParent = path.relative(target, path.dirname(file.path))
      if (relativeParent.startsWith('..') || path.isAbsolute(relativeParent)) ancestorsSafe = false
      if (ancestorsSafe && relativeParent && relativeParent !== '.') {
        for (const segment of relativeParent.split(path.sep)) {
          parent = path.join(parent, segment)
          const parentInfo = await lstat(smartClearFsPath(parent)).catch(() => undefined)
          const expectedParent = directoryIdentity.get(pathKey(parent))
          if (!parentInfo?.isDirectory() || parentInfo.isSymbolicLink() || !expectedParent
            || (expectedParent.dev !== undefined && parentInfo.dev !== expectedParent.dev)
            || (expectedParent.ino !== undefined && parentInfo.ino !== expectedParent.ino)) {
            ancestorsSafe = false
            break
          }
        }
      }
      const currentRootInfo = await lstat(smartClearFsPath(target)).catch(() => undefined)
      if (!currentRootInfo?.isDirectory() || currentRootInfo.isSymbolicLink()
        || (options.rootIdentity?.dev !== undefined && currentRootInfo.dev !== options.rootIdentity.dev)
        || (options.rootIdentity?.ino !== undefined && currentRootInfo.ino !== options.rootIdentity.ino)) ancestorsSafe = false
      if (!ancestorsSafe) {
        outcome.failed.push(file.path)
        outcome.children.push({ path: file.path, kind: 'file', status: 'changed', bytes: 0, reason: '父目录在签发后发生变化或成为链接' })
        continue
      }
      const current = await lstat(smartClearFsPath(file.path)).catch(() => undefined)
      if (!current?.isFile() || current.isSymbolicLink()
        || current.size !== file.size || current.mtimeMs !== file.mtimeMs
        || (file.dev !== undefined && current.dev !== file.dev)
        || (file.ino !== undefined && current.ino !== file.ino)) {
        outcome.failed.push(file.path)
        outcome.children.push({ path: file.path, kind: 'file', status: 'changed', bytes: 0, reason: '文件类型、大小、修改时间或文件系统身份与签发清单不一致' })
        continue
      }
      try {
        const removed = await deletePath(file.path, { recursive: false, retries: options.retries ?? 2 })
        outcome.bytes += removed.bytes
        outcome.children.push({ path: file.path, kind: 'file', status: 'deleted', bytes: removed.bytes })
      } catch (error) {
        const reason = describeDeleteError(error)
        outcome.failed.push(file.path)
        outcome.children.push({ path: file.path, kind: 'file', status: 'failed', bytes: 0, reason })
      }
    }
    if (outcome.cancelled) break
  }

  // 只移除票据明确授权且身份未变化的空子目录；新建/替换目录不会被移除。
  if (!outcome.cancelled) {
    for (const directory of directories.slice(1).reverse()) {
      if (options.signal?.aborted) {
        outcome.cancelled = true
        break
      }
      let directoryChainSafe = true
      const relativeParent = path.relative(target, path.dirname(directory.path))
      if (relativeParent.startsWith('..') || path.isAbsolute(relativeParent)) directoryChainSafe = false
      if (directoryChainSafe && relativeParent && relativeParent !== '.') {
        let parent = target
        for (const segment of relativeParent.split(path.sep)) {
          parent = path.join(parent, segment)
          const parentInfo = await lstat(smartClearFsPath(parent)).catch(() => undefined)
          const expectedParent = directoryIdentity.get(pathKey(parent))
          if (!parentInfo?.isDirectory() || parentInfo.isSymbolicLink() || !expectedParent
            || (expectedParent.dev !== undefined && parentInfo.dev !== expectedParent.dev)
            || (expectedParent.ino !== undefined && parentInfo.ino !== expectedParent.ino)) {
            directoryChainSafe = false
            break
          }
        }
      }
      const currentRootInfo = await lstat(smartClearFsPath(target)).catch(() => undefined)
      if (!currentRootInfo?.isDirectory() || currentRootInfo.isSymbolicLink()
        || (options.rootIdentity?.dev !== undefined && currentRootInfo.dev !== options.rootIdentity.dev)
        || (options.rootIdentity?.ino !== undefined && currentRootInfo.ino !== options.rootIdentity.ino)) directoryChainSafe = false
      const info = await lstat(smartClearFsPath(directory.path)).catch(() => undefined)
      if (!directoryChainSafe) {
        outcome.failed.push(directory.path)
        outcome.children.push({ path: directory.path, kind: 'directory', status: 'changed', bytes: 0, reason: '目录父级链在执行期间发生变化' })
        continue
      }
      if (!info) {
        outcome.failed.push(directory.path)
        outcome.children.push({ path: directory.path, kind: 'directory', status: 'changed', bytes: 0, reason: '目录已不存在或被外部移除' })
        continue
      }
      if (!info.isDirectory() || info.isSymbolicLink()
        || (directory.dev !== undefined && info.dev !== directory.dev)
        || (directory.ino !== undefined && info.ino !== directory.ino)) {
        outcome.failed.push(directory.path)
        outcome.children.push({ path: directory.path, kind: 'directory', status: 'changed', bytes: 0, reason: '目录身份与签发清单不一致' })
        continue
      }
      try {
        await rmdir(smartClearFsPath(directory.path))
        outcome.children.push({ path: directory.path, kind: 'directory', status: 'directory-removed', bytes: 0 })
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code
        if (code === 'ENOTEMPTY' || code === 'EEXIST') {
          // 保留非空目录是 clear 语义下的预期结果（里面可能还有 busy/unknown 项），
          // 不是删除失败；否则智能部分清理会把正常保留的目录误报为 failure。
          outcome.children.push({ path: directory.path, kind: 'directory', status: 'directory-not-empty', bytes: 0, reason: '目录仍包含被跳过的项目或签发后新建的内容' })
        } else if (code !== 'ENOENT') {
          outcome.failed.push(directory.path)
          outcome.children.push({ path: directory.path, kind: 'directory', status: 'failed', bytes: 0, reason: describeDeleteError(error) })
        }
      }
    }
  }

  // 对签发后新增的内容只做发现与审计，不扩展授权、不删除。
  // 对于清单中的 busy/unknown 项仍按其原始状态保留，不重复标记。
  if (options.manifest) {
    for (const directory of directories) {
      const dirInfo = await lstat(smartClearFsPath(directory.path)).catch(() => undefined)
      if (!dirInfo?.isDirectory() || dirInfo.isSymbolicLink()) continue
      const entries = await readdir(smartClearFsPath(directory.path), { withFileTypes: true }).catch(() => undefined)
      if (!entries) continue
      for (const entry of entries) {
        const childPath = path.join(directory.path, entry.name)
        if (authorizedPaths.has(pathKey(childPath))) continue
        const info = await lstat(smartClearFsPath(childPath)).catch(() => undefined)
        const kind: CleanItemChildResult['kind'] = info?.isSymbolicLink() ? 'link' : info?.isDirectory() ? 'directory' : info?.isFile() ? 'file' : 'unsupported'
        outcome.failed.push(childPath)
        outcome.children.push({ path: childPath, kind, status: 'not-attempted', bytes: 0, reason: '该项目未包含在签发时的子项授权清单中，已保留' })
      }
    }
  }
  if (outcome.cancelled) {
    const recorded = new Set(outcome.children.map((child) => pathKey(child.path)))
    for (const file of files) {
      if (!recorded.has(pathKey(file.path))) outcome.children.push({ path: file.path, kind: 'file', status: 'not-attempted', bytes: 0, reason: '清理取消，尚未处理' })
    }
  }
  return outcome
}

/**
 * 目录预检：只做「顶层目录能否读取」的快速检查，不递归、不逐文件试探。
 *
 * 早期实现递归 `open(file, 'r+')`：超过 5000 项或遇到只读/占用文件就整目录跳过，
 * 浏览器缓存、`%TEMP%` 这类大目录会永远清不掉。现在大目录/占用子项交给逐项删除
 * （`clearDirectory`）并如实返回部分结果，预检只负责拦住"连目录都读不了"的情况。
 */
export async function preflightDirectory(root: string): Promise<PreflightResult> {
  try {
    const entries = await readdir(root, { withFileTypes: true })
    return { ok: true, entries: entries.length }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? 'UNKNOWN'
    return { ok: false, path: root, message: '无法读取目录（' + code + '），已跳过' }
  }
}

/**
 * 递归扫描目录子树，返回第一个命中的受保护目录（`.git` / `.venv` / 微信数据等）。
 *
 * `PathPolicyService.containsProtected()` 只覆盖「系统保护目录前缀树」，
 * 不会检查普通目录里嵌着 `.git` 这类受保护名目录；递归删除前必须单独扫一遍，
 * 否则删除 `D:\Projects\foo` 会把 `foo\.git` 一起删掉（defect-log D-72）。
 */
async function findProtectedDescendant(root: string): Promise<string | undefined> {
  const stack: string[] = [root]
  while (stack.length) {
    const dir = stack.pop()!
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      // 符号链接/联接点不跟进去（删除时也只删链接本身）
      if (!entry.isDirectory()) continue
      const full = dir + (dir.endsWith('\\') ? '' : '\\') + entry.name
      if (protectedComponentName(entry.name)) return full
      stack.push(full)
    }
  }
  return undefined
}

export class ExecutorService extends Service {
  static inject = ['compensate', 'recycleBin', 'settings', 'system', 'pathPolicy']

  constructor(ctx: Context) {
    super(ctx, 'executor')
  }

  async execute(ticket: unknown, options: ExecuteOptions = {}): Promise<ExecuteOutcome> {
    if (!isCleanTicket(ticket)) throw new Error('执行器拒绝：缺少补偿链令牌')

    const outcome: ExecuteOutcome = {
      results: [],
      freedBytes: 0,
      recycledBytes: 0,
      quarantinedBytes: 0,
      vanished: 0,
      skipped: 0,
      failed: 0,
      cancelled: false,
    }
    if (options.signal?.aborted) {
      outcome.cancelled = true
      return outcome
    }
    if (options.dryRun) {
      for (const item of ticket.items) {
        outcome.results.push({ itemId: item.itemId, path: item.path, ok: true, bytes: item.size })
      }
      return outcome
    }
    // 一次性令牌：真正执行前先消费（dryRun 只是预览，不烧票）。
    // 过期或重放都在这里拒绝，且消费在第一个 await 之前完成，天然原子。
    const consumed = this.ctx.compensate.consume(ticket)
    if (!consumed.ok) throw new Error(`执行器拒绝：${consumed.message}`)

    const settings = this.ctx.settings.get()
    const recycleQueue: CleanTicketItem[] = []
    const plainQueue: CleanTicketItem[] = []
    const pending = new Map<string, CleanTicketItem>()
    // 一次批量查询所有文件项的句柄状态；逐项 recheck 复用结果，避免 N 次 PowerShell。
    // 查询失败时返回 unknown，recheck 会保守跳过对应文件，不会误删。
    const restartManager = process.platform === 'win32'
      && ticket.items.some((item) => item.kind === 'file')
      ? await queryRestartManagerFiles(
        ticket.items.filter((item) => item.kind === 'file').map((item) => item.path),
        { timeoutMs: 60_000, signal: options.signal },
      )
      : undefined
    const effectiveOptions: ExecuteOptions = { ...options, ...(restartManager ? { restartManager } : {}) }

    // 第一遍：复核 + 分类（回收站批量处理效率最高）
    for (const item of ticket.items) {
      if (effectiveOptions.signal?.aborted) break
      const rejection = await this.ctx.compensate.recheck(item, effectiveOptions.restartManager)
      if (rejection) {
        if (rejection.reason === 'vanished') outcome.vanished++
        else outcome.skipped++
        const result: CleanItemResult = { itemId: item.itemId, path: item.path, ok: false, bytes: 0, error: rejection.message }
        outcome.results.push(result)
        options.onItem?.(result)
        continue
      }
      if (item.mode === 'recycle') {
        recycleQueue.push(item)
        pending.set(item.itemId, item)
        continue
      }
      plainQueue.push(item)
    }

    // 第二遍：批量进回收站
    if (recycleQueue.length && !options.signal?.aborted) {
      const approvedRecycle: CleanTicketItem[] = []
      for (const item of recycleQueue) {
        const lastCheck = await this.ctx.compensate.recheck(item, effectiveOptions.restartManager)
        if (lastCheck) {
          outcome.skipped++
          const result: CleanItemResult = { itemId: item.itemId, path: item.path, ok: false, bytes: 0, error: lastCheck.message }
          outcome.results.push(result)
          options.onItem?.(result)
        } else approvedRecycle.push(item)
      }
      const receipt = approvedRecycle.length ? await this.ctx.recycleBin.recycle(
        approvedRecycle.map((item) => ({ path: item.path, isDirectory: item.kind === 'directory' })),
      ) : { ok: [], failed: [] }
      const okSet = new Set(receipt.ok.map((value) => pathKey(value)))
      const failedMap = new Map(receipt.failed.map((item) => [pathKey(item.path), item.message]))
      for (const item of approvedRecycle) {
        const key = pathKey(item.path)
        let result: CleanItemResult
        if (okSet.has(key)) {
          outcome.recycledBytes += item.size
          result = { itemId: item.itemId, path: item.path, ok: true, bytes: item.size }
        } else {
          const message = failedMap.get(key) ?? '回收站调用失败'
          outcome.skipped++
          result = { itemId: item.itemId, path: item.path, ok: false, bytes: 0, error: message }
        }
        outcome.results.push(result)
        options.onItem?.(result)
        pending.delete(item.itemId)
      }
    }

    // 非回收站项并发执行；runOne 会在实际操作前再做一次最后时刻复核。
    const settled = await mapLimit(plainQueue, 16, (item) => this.runOne(item, effectiveOptions, settings.clean.retries))
    for (const result of settled) {
      if (!result) continue
      this.absorb(outcome, result)
      options.onItem?.(result)
    }
    outcome.cancelled = Boolean(options.signal?.aborted)
    outcome.failed = outcome.results.filter((result) => !result.ok).length
    return outcome
  }

  /**
   * 内部维护路径的受控删除（唯一删除入口的「内部通道」）。
   *
   * 回收站 `$I/$R`、启动文件夹快捷方式、隔离区、日志、插件 staging 等路径
   * 被路径策略保护或不属于用户清理辖区，不能走补偿链；插件也不再直接
   * `fs.unlink`，而是按 reason 交给执行器校验前缀后删除，保证所有删除
   * 都从执行器这一个出口走，并留下日志。
   */
  async deleteInternal(target: string, reason: InternalDeleteReason): Promise<InternalDeleteResult> {
    const env = this.ctx.system.env
    const normalized = normalizePath(target)
    const deny = (message: string): InternalDeleteResult => {
      this.ctx.logger?.warn?.('内部删除被拒绝（%s）：%s — %s', reason, target, message)
      return { ok: false, bytes: 0, error: message }
    }
    if (!normalized) return deny('路径为空')
    const dataDir = env.dataDir
    const dataRoots: Record<Exclude<InternalDeleteReason, 'recycle-bin' | 'startup-entry' | 'mover-source'>, string[]> = {
      quarantine: [path.join(dataDir, 'quarantine')],
      logs: [path.join(dataDir, 'logs')],
      'log-file': [path.join(dataDir, 'logs')],
      'plugin-staging': [path.join(dataDir, 'plugins', '.staging')],
      'plugin-package': [path.join(dataDir, 'plugins')],
      'generated-plugins': [path.join(dataDir, 'generated-plugins')],
    }
    if (reason === 'recycle-bin') {
      // 只允许 X:\$Recycle.Bin\<SID>\$I* / $R*
      const drive = path.parse(normalized).root
      if (!drive) return deny('不是绝对路径')
      if (!isSubPath(`${drive}\\$Recycle.Bin`, normalized)) return deny('不在 $Recycle.Bin 目录内')
      if (!/^\$[IR]/i.test(path.basename(normalized))) return deny('不是 $I/$R 回收站文件')
    } else if (reason === 'startup-entry') {
      // 只允许启动文件夹的直接子项，且必须是快捷方式（startup 插件只上报 .lnk/.url）
      const startupDirs = [
        path.join(env.appData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'),
        path.join(env.programData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'),
      ]
      const parent = path.dirname(normalized)
      if (!startupDirs.some((dir) => isSubPath(dir, normalized)) || !startupDirs.some((dir) => pathKey(dir) === pathKey(parent))) {
        return deny('不在启动文件夹内')
      }
      if (!/\.(lnk|url)$/i.test(normalized)) return deny('不是快捷方式文件')
    } else if (reason === 'mover-source') {
      // 搬家后删除源文件：源路径仍必须落在当前允许清理范围内（与删除同一套策略）
      const check = this.ctx.pathPolicy.check(normalized)
      if (!check.allowed) return deny(`路径不在允许清理范围（${check.reason ?? 'outside'}）`)
    } else if (!dataRoots[reason].some((root) => isSubPath(root, normalized))) {
      return deny('不在允许的内部维护目录内')
    } else if (reason === 'plugin-package' && pathKey(normalized) === pathKey(path.join(dataDir, 'plugins'))) {
      return deny('不能删除插件包根目录')
    }
    try {
      const info = await lstat(normalized).catch(() => undefined)
      const result = await deletePath(normalized, { recursive: Boolean(info?.isDirectory()), retries: 1 })
      this.ctx.logger?.debug?.('内部删除（%s）：%s', reason, target)
      return { ok: true, bytes: result.bytes }
    } catch (error) {
      return { ok: false, bytes: 0, error: describeDeleteError(error) }
    }
  }

  /** 单条执行：删除 / 清空 / 隔离 */
  private async runOne(item: CleanTicketItem, options: ExecuteOptions, retries: number): Promise<CleanItemResult | undefined> {
    if (options.signal?.aborted) return undefined
    const fail = (message: string): CleanItemResult => ({ itemId: item.itemId, path: item.path, ok: false, bytes: 0, error: message })
    try {
      // 第二次执行窗口复核：批量预检/排队期间路径仍可能被替换；在移动、压缩或删除前再次核对。
      // 这能缩小 TOCTOU 窗口，但 Node 路径 API 不是句柄相对操作，无法彻底消除最后一次检查后的竞态。
      const lastCheck = await this.ctx.compensate.recheck(item, options.restartManager)
      if (lastCheck) return fail(lastCheck.message)
      // 隔离区：可恢复，按"移动前的体积"计量
      if (item.mode === 'quarantine') {
        if (!options.session) return fail('隔离区未初始化')
        await options.session.move(item.path, item.taskId, item.size)
        return { itemId: item.itemId, path: item.path, ok: true, bytes: item.size, quarantined: true }
      }
      // 数据库压缩：不删除数据，只回收空闲页
      if (item.action === 'compact') {
        const result = await compactSqlite(item.path)
        return { itemId: item.itemId, path: item.path, ok: true, bytes: result.freed }
      }
      // 目录预检：只拦“连顶层目录都读不了”的情况；大目录/占用子项降级为逐项删除
      if (item.kind === 'directory' || item.action === 'clear') {
        const preflight = await preflightDirectory(item.path)
        if (!preflight.ok) return fail(preflight.message)
        // 子树里嵌着受保护目录名（.git/.venv/微信数据等）时整项拒绝：
        // 策略层的 containsProtected 只覆盖系统保护目录，不覆盖这类名字。
        const protectedDescendant = await findProtectedDescendant(item.path)
        if (protectedDescendant) {
          return fail(`目录包含受保护目录（${protectedDescendant}），已拒绝整项删除`)
        }
      }
      if (options.signal?.aborted) return undefined
      // 清空语义：只删子项，保留目录；部分失败时如实返回已释放字节
      if (item.action === 'clear') {
        const result = process.platform === 'win32'
          ? await clearDirectoryWithRestartManager(item.path, { retries, signal: options.signal, manifest: item.children ?? [], rootIdentity: { dev: item.dev, ino: item.ino } })
          : await clearDirectoryFromManifest(item.path, { manifest: item.children ?? [], rootIdentity: { dev: item.dev, ino: item.ino }, signal: options.signal })
        const skippedBusy = 'skippedBusy' in result ? result.skippedBusy : 0
        const skippedUnknown = 'skippedUnknown' in result ? result.skippedUnknown : 0
        const preservedLinks = result.skippedLinks
        if (result.cancelled) {
          return { itemId: item.itemId, path: item.path, ok: false, bytes: result.bytes, error: `清理已取消，已释放 ${result.bytes} 字节；当前目录可能仍有未处理项目`, children: 'children' in result ? result.children : undefined }
        }
        if (result.failed.length || skippedBusy || skippedUnknown || preservedLinks) {
          const reasons = [
            skippedBusy ? `${skippedBusy} 个文件被占用` : '',
            skippedUnknown ? `${skippedUnknown} 个文件占用状态未知` : '',
            preservedLinks ? `${preservedLinks} 个链接为安全起见保留` : '',
            result.failed.length ? `${result.failed.length} 个子项删除失败或状态变化` : '',
          ].filter(Boolean).join('；')
          return {
            itemId: item.itemId,
            path: item.path,
            ok: false,
            bytes: result.bytes,
            error: `目录已部分清理，保留目录及未能安全处理的项目（${reasons}）`,
            children: 'children' in result ? result.children : undefined,
          }
        }
        return { itemId: item.itemId, path: item.path, ok: true, bytes: result.bytes, children: 'children' in result ? result.children : undefined }
      }
      if (item.kind === 'directory') return await this.deleteDirectory(item, options, retries)
      if (options.signal?.aborted) return undefined
      if (process.platform === 'win32' && item.mode === 'delete' && item.kind === 'file' && item.action === 'delete') {
        // When the optional native addon is installed, delete the opened file object
        // by handle while denying new write/delete opens. Never silently fall back
        // after a native attempt fails; only an absent addon uses the legacy path.
        const native = windowsDeleteFileByHandle(item.path, { size: item.size, mtimeMs: item.mtimeMs, volumeSerial: item.devId, fileId: item.inoId })
        if (native) {
          if (native.status !== 'deleted') {
            return fail(`Windows 原生句柄删除拒绝执行（${native.status}，Win32 ${native.win32Error}）；目标已保留或状态不确定`)
          }
          return { itemId: item.itemId, path: item.path, ok: true, bytes: item.size }
        }
      }
      const before = await stat(item.path).then((info) => info.size).catch(() => item.size)
      const result = await deletePath(item.path, { recursive: true, retries })
      const freed = result.bytes || before
      return { itemId: item.itemId, path: item.path, ok: true, bytes: freed }
    } catch (error) {
      return fail(describeDeleteError(error))
    }
  }

  /**
   * 删除目录：先清空子项、再删空目录。
   *
   * 不再因为「子项过多/某个子项被占用」整目录跳过；能删多少删多少，
   * 并如实返回已释放字节与失败子项数（部分结果不虚报成功）。
   */
  private async deleteDirectory(item: CleanTicketItem, options: ExecuteOptions, retries: number): Promise<CleanItemResult> {
    if (process.platform === 'win32') {
      const cleared = await clearDirectoryWithRestartManager(item.path, { retries, signal: options.signal, manifest: item.children ?? [], rootIdentity: { dev: item.dev, ino: item.ino } })
      const reasons = [
        cleared.skippedBusy ? `${cleared.skippedBusy} 个文件被占用` : '',
        cleared.skippedUnknown ? `${cleared.skippedUnknown} 个文件占用状态未知` : '',
        cleared.skippedLinks ? `${cleared.skippedLinks} 个链接为安全起见保留` : '',
        cleared.failed.length ? `${cleared.failed.length} 个子项删除失败或状态变化` : '',
      ].filter(Boolean).join('；')
      if (cleared.cancelled || options.signal?.aborted) {
        return { itemId: item.itemId, path: item.path, ok: false, bytes: cleared.bytes, error: `清理已取消，已释放 ${cleared.bytes} 字节；目录保留`, children: cleared.children }
      }
      if (reasons) {
        return { itemId: item.itemId, path: item.path, ok: false, bytes: cleared.bytes, error: `目录已部分清理，保留目录及未能安全处理的项目（${reasons}）`, children: cleared.children }
      }
      try {
        // 非递归移除：即使目录在最后一次检查后被写入，也只会失败，不会连带删除新内容。
        const remaining = await readdir(smartClearFsPath(item.path))
        if (remaining.length) {
          return { itemId: item.itemId, path: item.path, ok: false, bytes: cleared.bytes, error: '目录清理后仍出现新内容，已保留目录以避免删除未审核文件', children: cleared.children }
        }
        const rootInfo = await lstat(smartClearFsPath(item.path))
        if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()
          || (item.dev !== undefined && rootInfo.dev !== item.dev)
          || (item.ino !== undefined && rootInfo.ino !== item.ino)) {
          return { itemId: item.itemId, path: item.path, ok: false, bytes: cleared.bytes, error: '目录在清理期间发生类型变化，已拒绝删除', children: cleared.children }
        }
        const removed = await deletePath(item.path, { recursive: false, retries })
        return { itemId: item.itemId, path: item.path, ok: true, bytes: cleared.bytes + removed.bytes, children: cleared.children }
      } catch (error) {
        return { itemId: item.itemId, path: item.path, ok: false, bytes: cleared.bytes, error: `目录内容已部分清理，但目录本身删除失败：${describeDeleteError(error)}`, children: cleared.children }
      }
    }
    const cleared = await clearDirectoryFromManifest(item.path, { manifest: item.children ?? [], rootIdentity: { dev: item.dev, ino: item.ino }, signal: options.signal })
    const bytes = cleared.bytes
    if (cleared.cancelled) {
      return { itemId: item.itemId, path: item.path, ok: false, bytes, error: '清理已取消，当前目录可能已部分清空' }
    }
    if (cleared.failed.length) {
      return {
        itemId: item.itemId,
        path: item.path,
        ok: false,
        bytes,
        error: `目录已部分清理：${cleared.failed.length} 个子项失败（可能被占用或无权限），其余已删除`,
      }
    }
    try {
      const removed = await deletePath(item.path)
      return { itemId: item.itemId, path: item.path, ok: true, bytes: bytes + removed.bytes }
    } catch (error) {
      return {
        itemId: item.itemId,
        path: item.path,
        ok: false,
        bytes,
        error: `目录内容已清空，但目录本身删除失败：${describeDeleteError(error)}`,
      }
    }
  }

  /** 汇总单个结果（隔离区与永久删除分开计量；部分清理也如实计入已释放字节） */
  private absorb(outcome: ExecuteOutcome, result: CleanItemResult): void {
    outcome.results.push(result)
    if (result.quarantined) {
      outcome.quarantinedBytes += result.bytes
      return
    }
    if (result.ok) {
      outcome.freedBytes += result.bytes
      return
    }
    outcome.failed++
    if (result.bytes > 0) outcome.freedBytes += result.bytes
  }
}
