/**
 * 补偿链服务（`ctx.compensate`）。
 *
 * 删除是「不可回滚的外部事实」，所以框架的 effect 帮不上忙；
 * 能做的是把删除前的七道检查显式化，并让唯一删除入口只接受"过链"的令牌：
 *
 *   ① 路径规范化  ② 黑名单  ③ 白名单  ④ 条件评估
 *   ⑤ 预览一致性  ⑥ 预算上限  ⑦ 回收站可用性
 *
 * 任何一步失败都返回结构化拒绝原因，由执行器与界面如实呈现（论文 5.3 / 表 5-2）。
 */
import { randomUUID } from 'node:crypto'
import { lstat, open, readdir } from 'node:fs/promises'
import path from 'node:path'
import { Service, type Context } from 'cordis'
import type { CleanItem, CleanMode } from '@cordclean/shared'
import { canonicalizePath, findLinkAncestor, normalizePath, powershell, queryRestartManagerFiles, toLongPath } from '@cordclean/utils'
import type { PathPolicyLike } from '@cordclean/shared'
import { TicketLedger } from './ticket-ledger.ts'

export type RejectReason =
  | 'normalize'
  | 'protected'
  | 'outside'
  | 'unsupported-kind'
  | 'in-use'
  | 'vanished'
  | 'changed'
  | 'changed-ratio'
  | 'budget'
  | 'recycle-unavailable'

export interface CompensateRejection {
  itemId: string
  path: string
  reason: RejectReason
  message: string
}

export interface CompensateRequest {
  items: CleanItem[]
  mode: CleanMode
  /** 覆盖默认预算（测试/特殊场景使用） */
  budget?: { maxFiles: number; maxBytes: number }
  signal?: AbortSignal
}

export interface CompensateStats {
  checked: number
  accepted: number
  rejected: number
  changed: number
  vanished: number
  /** 是否因为预算/一致性比例整批中止 */
  aborted: boolean
}

export interface CompensateOutcome {
  ticket?: CleanTicket
  rejections: CompensateRejection[]
  stats: CompensateStats
}

const TICKET_BRAND = Symbol('cordclean.clean-ticket')

/** 通过补偿链的删除令牌：只有本模块能构造，执行器只认这个身份 */
export class CleanTicket {
  readonly [TICKET_BRAND] = true
  readonly items: CleanTicketItem[]
  constructor(
    readonly id: string,
    readonly mode: CleanMode,
    items: CleanTicketItem[],
    readonly issuedAt: number,
    /** 一次性身份：执行器消费后同一令牌不能再次执行 */
    readonly nonce: string,
    /** 有效期截止时间：过期令牌一律拒绝（防签发后长时间休眠再执行） */
    readonly expiresAt: number,
  ) {
    // 票据签发后冻结根项和子项授权，避免调用方在签发与执行之间扩充删除范围。
    this.items = Object.freeze(items.map((item) => Object.freeze({
      ...item,
      ...(item.children ? { children: Object.freeze(item.children.map((child) => Object.freeze({ ...child }))) as unknown as CleanTicketChild[] } : {}),
    }))) as unknown as CleanTicketItem[]
    Object.freeze(this)
  }
}

export interface CleanTicketChild {
  path: string
  kind: 'file' | 'directory' | 'link' | 'unsupported'
  size: number
  mtimeMs: number
  /** 文件系统对象身份提示；执行前同时比较，减少同路径替换风险。 */
  dev?: number
  ino?: number
  /** Windows 原生文件身份（十进制字符串，避免 64 位 ID 经 JS number 精度损失）。 */
  devId?: string
  inoId?: string
}

export interface CleanTicketItem {
  itemId: string
  path: string
  kind: 'file' | 'directory'
  size: number
  /** 文件系统身份提示；执行前与子项清单一起复核。 */
  dev?: number
  ino?: number
  /** Windows 原生卷序列号与文件 ID；不经过 IEEE-754 number。 */
  devId?: string
  inoId?: string
  /** 签发时的 mtime/ctime/mode：执行前复核同路径内容与对象状态是否变化 */
  mtimeMs: number
  ctimeMs?: number
  modeBits?: number
  /** clear = 清空目录内容、保留目录 */
  action: 'delete' | 'clear' | 'compact'
  /** 该项实际采用的删除方式（回收站不可用时逐项回落隔离区） */
  mode: CleanMode
  taskId: string
  /** 规则要求跳过被运行中进程使用的目标；执行前复核时再次检查 */
  skipIfInUse?: boolean
  /** 目录永久删除/清空时签发的受限子项清单；不在清单中的新文件永不获得删除授权。 */
  children?: CleanTicketChild[]
}

/** 运行期身份校验：类型标注挡不住 any，必须用私有 brand */
export function isCleanTicket(value: unknown): value is CleanTicket {
  return !!value && typeof value === 'object' && (value as any)[TICKET_BRAND] === true
}

/** 预览一致性阈值：不一致比例超过 5% 整批中止 */
export const CHANGE_RATIO_LIMIT = 0.05

/** 令牌有效期：签发后超过该时间未执行，一律拒绝（防“签发后休眠再执行”） */
export const TICKET_TTL_MS = 5 * 60_000

/** 执行前复核允许的 mtime 偏差（文件系统时间精度与快速写入） */

const RECHECK_MTIME_TOLERANCE_MS = 2000
/** 单个目录票据最多授权的子项数，超出时整项拒绝签发，避免无界枚举和超大票据。 */
export const MAX_DIRECTORY_TICKET_CHILDREN = 20_000

async function buildDirectoryTicketChildren(
  root: string,
  signal?: AbortSignal,
): Promise<{ children?: CleanTicketChild[]; error?: string }> {
  const rootInfo = await lstat(toLongPath(root)).catch(() => undefined)
  if (!rootInfo?.isDirectory() || rootInfo.isSymbolicLink()) return { error: '目录在签发子项授权前已消失或变成链接' }
  const children: CleanTicketChild[] = []
  const stack = [root]
  while (stack.length) {
    if (signal?.aborted) return { error: '子项授权枚举已取消' }
    const directory = stack.pop()!
    let entries
    try {
      entries = await readdir(toLongPath(directory), { withFileTypes: true })
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? 'UNKNOWN'
      return { error: `无法完整枚举目录子项（${code}），拒绝签发不完整授权` }
    }
    for (const entry of entries) {
      if (signal?.aborted) return { error: '子项授权枚举已取消' }
      const childPath = path.join(directory, entry.name)
      const info = await lstat(toLongPath(childPath)).catch(() => undefined)
      if (!info) return { error: `枚举期间子项发生变化，拒绝签发：${childPath}` }
      let kind: CleanTicketChild['kind']
      if (info.isSymbolicLink()) kind = 'link'
      else if (info.isDirectory()) kind = 'directory'
      else if (info.isFile()) kind = 'file'
      else kind = 'unsupported'
      children.push({
        path: childPath,
        kind,
        size: info.size,
        mtimeMs: info.mtimeMs,
        dev: Number.isFinite(info.dev) ? info.dev : undefined,
        ino: Number.isFinite(info.ino) ? info.ino : undefined,
      })
      if (children.length > MAX_DIRECTORY_TICKET_CHILDREN) {
        return { error: `目录子项超过安全授权上限 ${MAX_DIRECTORY_TICKET_CHILDREN}，请缩小清理范围` }
      }
      if (kind === 'directory') stack.push(childPath)
    }
  }
  return { children }
}

export class CompensateService extends Service {
  static inject = ['pathPolicy', 'settings', 'recycleBin', 'system']

  private readonly ledger: TicketLedger

  constructor(ctx: Context) {
    super(ctx, 'compensate')
    this.ledger = new TicketLedger(ctx.system.env.dataDir)
  }

  /** 执行七步链，通过则签发令牌 */
  async issue(request: CompensateRequest): Promise<CompensateOutcome> {
    const rejections: CompensateRejection[] = []
    const stats: CompensateStats = { checked: 0, accepted: 0, rejected: 0, changed: 0, vanished: 0, aborted: false }
    const settings = this.ctx.settings.get()
    const budget = request.budget ?? settings.clean.budget
    const policy = this.ctx.pathPolicy
    const candidates: CleanTicketItem[] = []
    const linkCache = new Map<string, string | undefined>()
    // 允许根本身若被替换成联接点，删除会落到辖区外；每个���只检查一次
    const rootLinkCache = new Map<string, string | undefined>()

    const reject = (item: CleanItem, reason: RejectReason, message: string) => {
      rejections.push({ itemId: item.id, path: item.path, reason, message })
      stats.rejected++
    }

    // ⑥ 预算：先看规模，超了直接整批拒绝，不做任何删除
    const totalBytes = request.items.reduce((sum, item) => sum + Math.max(0, item.size), 0)
    if (request.items.length > budget.maxFiles || totalBytes > budget.maxBytes) {
      stats.aborted = true
      for (const item of request.items) {
        reject(item, 'budget', `超出单次清理预算（${request.items.length} 项 / ${totalBytes} 字节）`)
      }
      return { rejections, stats }
    }

    // Windows 文件句柄级占用查询：一次批量调用 PowerShell，在内部逐文件使用
    // Restart Manager session；只查文件，不把目录注册为资源（目录注册可能拒绝访问）。
    // 查询失败/权限不足返回 unknown，必须保守跳过。
    const restartManagerChecks = process.platform === 'win32'
      ? await queryRestartManagerFiles(request.items.filter((item) => item.kind === 'file').map((item) => item.path), { timeoutMs: 60_000, signal: request.signal })
      : undefined

    for (const item of request.items) {
      stats.checked++
      if (request.signal?.aborted) break
      // ④ 条件：只处理文件与目录，其余类型必须由插件自定义清理
      if (item.kind !== 'file' && item.kind !== 'directory') {
        reject(item, 'unsupported-kind', '该类型需要插件自定义清理逻辑')
        continue
      }
      // ① 规范化：相对路径、空路径、盘符根一律拒绝
      const normalized = normalizePath(item.path)
      if (!normalized || !/^[a-zA-Z]:\\/.test(normalized)) {
        reject(item, 'normalize', '路径不是绝对路径')
        continue
      }
      const canonical = canonicalizePath(normalized)
      if (/^[a-zA-Z]:\\?$/.test(canonical)) {
        reject(item, 'normalize', '拒绝处理驱动器根目录')
        continue
      }

      const clear = item.kind === 'directory' && (item.meta as any)?.action === 'clear'
      // ② 黑名单 / ③ 白名单：受保护路径拒绝；清空语义走清空白名单
      // 清空语义优先走清空白名单；白名单未命中时回落到普通辖区（受保护目录仍会被拒绝）
      const clearCheck = clear ? policy.checkClear(canonical) : undefined
      const check = clearCheck?.allowed ? clearCheck : policy.check(canonical)
      if (!check.allowed) {
        const reason: RejectReason = check.reason === 'protected' ? 'protected' : check.reason === 'name-denied' ? 'protected' : 'outside'
        reject(item, reason, `路径被策略拒绝（${check.reason ?? 'unknown'}${check.detail ? `：${check.detail}` : ''}）`)
        continue
      }
      if (!clear && item.kind === 'directory' && policy.containsProtected(canonical)) {
        reject(item, 'protected', '目标目录包含受保护的系统目录')
        continue
      }
      // ③ 白名单：必须命中某个允许根（clear 走清空白名单）
      if (!clear) {
        const root = policy.rootOf(canonical)
        if (!root) {
          reject(item, 'outside', '不在任何已声明的清理辖区内')
          continue
        }
      }

      // ④ 条件：链接祖先检查（防止经 junction 穿透到辖区外）
      if (clear) {
        if (await isLink(canonical)) {
          reject(item, 'protected', '清空目标本身是符号链接/联接点，已拒绝')
          continue
        }
      } else {
        const stopAt = policy.rootOf(canonical) ?? path.parse(canonical).root
        const stopKey = stopAt.toLowerCase()
        let rootLink = rootLinkCache.get(stopKey)
        if (rootLink === undefined && !rootLinkCache.has(stopKey)) {
          rootLink = (await isLinkPath(stopAt)) ? stopAt : undefined
          rootLinkCache.set(stopKey, rootLink)
        }
        if (rootLink) {
          reject(item, 'protected', `允许根本身是联接点/符号链接，已拒绝：${rootLink}`)
          continue
        }
        const link = await linkAncestorOf(canonical, stopAt, linkCache)
        if (link) {
          reject(item, 'protected', `路径包含联接点或符号链接，已拒绝：${link}`)
          continue
        }
      }

      // ④b 规则级 skipIfInUse：目标目录/缓存被运行中进程使用（可执行文件/命令行位于目标内）时跳过
      if (item.meta?.skipIfInUse === true && (await isProcessUsing(canonical))) {
        reject(item, 'in-use', '目标正被运行中的程序使用，已跳过（规则要求 skipIfInUse）')
        continue
      }

      // ④ 条件：Restart Manager 句柄级检查优先；未知状态保守跳过。
      if (item.kind === 'file' && restartManagerChecks) {
        const rm = restartManagerChecks.get(normalizeForMatch(canonical))
        if (!rm || rm.state === 'unknown') {
          reject(item, 'in-use', `无法确认文件句柄占用状态，已保守跳过${rm?.error ? `：${rm.error}` : ''}`)
          continue
        }
        if (rm.state === 'busy') {
          const names = rm.processes.map((proc) => proc.appName || `PID ${proc.pid}`).slice(0, 3).join('、')
          reject(item, 'in-use', `Restart Manager 检测到文件被占用${names ? `：${names}` : ''}`)
          continue
        }
      }
      // 仍保留文件系统独占探测作为第二道检查。
      if (item.kind === 'file' && (await isFileBusy(canonical))) {
        reject(item, 'in-use', '文件正被其它程序占用（文件系统独占检查）')
        continue
      }

      // ⑤ 预览一致性：扫描后文件被改过/删掉，不按旧预览删除
      let currentSize = item.size
      let currentMtime = 0
      let currentCtime = 0
      let currentMode = 0
      let currentDev: number | undefined
      let currentIno: number | undefined
      let currentDevId: string | undefined
      let currentInoId: string | undefined
      try {
        const info = await lstat(canonical)
        if (process.platform === 'win32' && item.kind === 'file') {
          const exact = await lstat(canonical, { bigint: true })
          // Two stat calls must describe the same object/state; otherwise do not
          // combine metadata from one observation with the file ID from another.
          // `lstat(..., { bigint: true })` 返回整数毫秒，普通 Stats 的 mtimeMs 含小数；
          // NTFS 的 100ns 精度会表现为 <1ms 的差异。这里只允许同一时间戳精度范围内的差异，
          // 不能要求浮点值逐位相等，否则 Windows 上所有文件都会被误判为“混合快照”。
          const mtimeDrift = Math.abs(Number(exact.mtimeMs) - info.mtimeMs)
          if (Number(exact.dev) !== info.dev || Number(exact.ino) !== info.ino ||
              Number(exact.size) !== info.size || mtimeDrift > 1) {
            stats.changed++
            reject(item, 'changed', '签发期间文件身份或元数据再次变化，拒绝混合快照')
            continue
          }
          currentDevId = exact.dev.toString()
          currentInoId = exact.ino.toString()
        }
        if (info.isSymbolicLink() || (item.kind === 'file' ? !info.isFile() : !info.isDirectory())) {
          stats.changed++
          reject(item, 'changed', '签发前复核：目标类型已变化或变成链接')
          continue
        }
        currentSize = info.size
        currentMtime = info.mtimeMs
        currentCtime = info.ctimeMs
        currentMode = info.mode
        currentDev = Number.isFinite(info.dev) ? info.dev : undefined
        currentIno = Number.isFinite(info.ino) ? info.ino : undefined
        // 目录的 stat.size 只是目录项大小（通常为 0），不能和聚合体积比较
        if (item.mtimeMs && item.mtimeMs > 0 && Math.abs(info.mtimeMs - item.mtimeMs) > 2000) {
          stats.changed++
          reject(item, 'changed', `文件修改时间已变化（预览 ${item.mtimeMs} → 现在 ${info.mtimeMs}）`)
          continue
        }
        if (item.kind === 'file' && item.size > 0 && info.size !== item.size) {
          stats.changed++
          reject(item, 'changed', `文件大小已变化（预览 ${item.size} → 现在 ${info.size}）`)
          continue
        }
      } catch {
        stats.vanished++
        reject(item, 'vanished', '目标已不存在（可能在扫描后被删除/移动）')
        continue
      }

      // ⑦ 回收站可用性：不可用且允许回落时改用隔离区，否则拒绝
      const compact = item.kind === 'file' && (item.meta as any)?.action === 'compact'
      // clear 语义是"删内容、留目录"，不能整目录进回收站，统一按永久删除处理
      let mode: CleanMode = clear || compact ? 'delete' : request.mode
      if (mode === 'recycle' && !(await this.ctx.recycleBin.available(canonical))) {
        if (settings.clean.quarantineFallback) mode = 'quarantine'
        else {
          reject(item, 'recycle-unavailable', '该卷回收站不可用')
          continue
        }
      }

      const action: 'delete' | 'clear' | 'compact' = clear ? 'clear' : (item.meta as any)?.action === 'compact' ? 'compact' : 'delete'
      let children: CleanTicketChild[] | undefined
      // 只有永久删除目录/clear 需要逐子项授权；回收站/隔离区仍保持整项可恢复移动语义。
      if (item.kind === 'directory' && mode === 'delete') {
        const manifest = await buildDirectoryTicketChildren(canonical, request.signal)
        if (!manifest.children) {
          reject(item, 'changed', manifest.error ?? '无法建立完整子项授权')
          continue
        }
        children = manifest.children
      }
      candidates.push({
        itemId: item.id,
        path: canonical,
        kind: item.kind,
        size: currentSize,
        dev: currentDev,
        ino: currentIno,
        ...(currentDevId ? { devId: currentDevId } : {}),
        ...(currentInoId ? { inoId: currentInoId } : {}),
        mtimeMs: currentMtime,
        ctimeMs: currentCtime,
        modeBits: currentMode,
        action,
        mode,
        taskId: item.taskId,
        ...(item.meta?.skipIfInUse === true ? { skipIfInUse: true } : {}),
        ...(children ? { children } : {}),
      })
      stats.accepted++
    }

    // ⑤ 预览一致性：不一致比例过高说明扫描结果已整体过期，整批中止
    const ratio = stats.checked ? stats.changed / stats.checked : 0
    if (ratio > CHANGE_RATIO_LIMIT) {
      stats.aborted = true
      for (const candidate of candidates) {
        rejections.push({
          itemId: candidate.itemId,
          path: candidate.path,
          reason: 'changed-ratio',
          message: `预览不一致比例 ${(ratio * 100).toFixed(1)}% 超过阈值，整批中止`,
        })
      }
      stats.accepted = 0
      stats.rejected += candidates.length
      return { rejections, stats }
    }

    if (!candidates.length) return { rejections, stats }
    const issuedAt = Date.now()
    const ticket = new CleanTicket(
      `t${issuedAt.toString(36)}-${randomUUID().slice(0, 8)}`,
      request.mode,
      candidates,
      issuedAt,
      randomUUID(),
      issuedAt + TICKET_TTL_MS,
    )
    return { ticket, rejections, stats }
  }

  /**
   * 消费令牌（同步、原子）：执行器在真正删除前调用。
   *
   * - 过期令牌拒绝（签发后超过 `TICKET_TTL_MS` 未执行）；
   * - 已消费令牌拒绝（同一张票不能执行第二次，防重放）；
   * - v0.8.0：消费记录 fsync 到 dataDir/audit/ticket-consumed.jsonl，进程重启后仍拒绝重放；
   *   账本读取/写入失败时 fail-closed，返回 ledger-unavailable。
   *
   * 进程内单线程执行，消费检查与持久化之间没有 await，保持进程内原子性。
   */
  consume(ticket: CleanTicket): { ok: true } | { ok: false; reason: 'replay' | 'expired' | 'ledger-unavailable'; message: string } {
    const now = Date.now()
    if (now > ticket.expiresAt) {
      return { ok: false, reason: 'expired', message: `令牌已过期（有效期 ${Math.round(TICKET_TTL_MS / 1000)} 秒），拒绝执行` }
    }
    if (!ticket.nonce) {
      return { ok: false, reason: 'ledger-unavailable', message: '令牌缺少一次性身份，无法写入删除授权审计账本，拒绝执行' }
    }
    return this.ledger.consume({
      nonce: ticket.nonce,
      ticketId: ticket.id,
      expiresAt: ticket.expiresAt,
      consumedAt: now,
    })
  }

  /**
   * 执行前的逐项复核（不信任令牌内容，论文 5.3 "令牌化入口"）。
   * 检查：路径策略 + 清空链接 + 存在性 + 签发后的 size/mtime 一致性。
   * 只做便宜且必须的检查；真正的删除仍由执行器完成。
   */
  async recheck(
    item: CleanTicketItem,
    /** 执行器预先批量查询的句柄状态；省略时退回逐项查询（兼容旧调用）。 */
    restartManagerChecks?: Map<string, import('@cordclean/utils').RestartManagerResult>,
  ): Promise<CompensateRejection | undefined> {
    if (item.kind === 'directory' && item.mode === 'delete' && !Array.isArray(item.children)) {
      return { itemId: item.itemId, path: item.path, reason: 'changed', message: '执行前复核：目录票据缺少签发时的子项授权清单，拒绝执行' }
    }
    const policy: PathPolicyLike = this.ctx.pathPolicy
    const clearCheck = item.action === 'clear' ? policy.checkClear(item.path) : undefined
    const check = clearCheck?.allowed ? clearCheck : policy.check(item.path)
    if (!check.allowed) {
      return { itemId: item.itemId, path: item.path, reason: 'protected', message: `执行前复核失败：${check.reason ?? 'policy'}` }
    }
    // 根项在执行前变成链接/联接点时一律拒绝，不能让目录操作穿透到目标树。
    if (await isLinkPath(item.path)) {
      return { itemId: item.itemId, path: item.path, reason: 'protected', message: '执行前复核：目标已变成联接点/符号链接' }
    }
    // 文件句柄级检查必须在执行前重新查询，缩小签发后新建句柄的竞态窗口。
    // 执行器可以传入一次性批量查询结果，避免每个清理项都启动一次 PowerShell。
    if (item.kind === 'file' && process.platform === 'win32') {
      const rm = restartManagerChecks
        ? restartManagerChecks.get(normalizeForMatch(item.path))
        : (await queryRestartManagerFiles([item.path], { timeoutMs: 15_000 })).values().next().value
      if (!rm || rm.state !== 'clear') {
        return { itemId: item.itemId, path: item.path, reason: 'in-use', message: rm?.state === 'busy' ? '执行前复核：Restart Manager 检测到文件仍被占用' : `执行前复核：无法确认文件句柄占用状态，已保守跳过${rm?.error ? `：${rm.error}` : ''}` }
      }
    }
    // 规则级占用保护必须在签发和执行前各检查一次，缩小扫描/签发与删除之间的竞态窗口。
    if (item.skipIfInUse && (await isProcessUsing(item.path, true))) {
      return { itemId: item.itemId, path: item.path, reason: 'in-use', message: '执行前复核：目标正被运行中的程序使用，已跳过（skipIfInUse）' }
    }
    let info
    try {
      info = await lstat(item.path)
    } catch {
      return { itemId: item.itemId, path: item.path, reason: 'vanished', message: '执行前复核：目标已不存在' }
    }
    if (info.isSymbolicLink() || (item.kind === 'file' ? !info.isFile() : !info.isDirectory())) {
      return { itemId: item.itemId, path: item.path, reason: 'changed', message: '执行前复核：目标类型已变化或变成链接' }
    }
    if ((item.dev !== undefined && info.dev !== item.dev) || (item.ino !== undefined && info.ino !== item.ino)) {
      return { itemId: item.itemId, path: item.path, reason: 'changed', message: '执行前复核：目标文件系统身份与签发时不一致' }
    }
    // 签发后同路径内容被替换：按签发时的 size/mtime 复核，不能只看“还在不在”
    if (item.kind === 'file') {
      if (item.size > 0 && info.size !== item.size) {
        return {
          itemId: item.itemId,
          path: item.path,
          reason: 'changed',
          message: `执行前复核：文件大小已变化（签发 ${item.size} → 现在 ${info.size}）`,
        }
      }
    }
    if (item.modeBits !== undefined && info.mode !== item.modeBits) {
      return { itemId: item.itemId, path: item.path, reason: 'changed', message: '执行前复核：文件类型或权限模式已变化' }
    }
    // 先报 mtime，再报 ctime：同一内容写入通常两者都会变化，用户更容易理解“修改时间”
    // 这一直接原因；ctime 作为额外兜底仍保留。
    if (item.mtimeMs > 0 && Math.abs(info.mtimeMs - item.mtimeMs) > RECHECK_MTIME_TOLERANCE_MS) {
      return {
        itemId: item.itemId,
        path: item.path,
        reason: 'changed',
        message: `执行前复核：修改时间已变化（签发 ${item.mtimeMs} → 现在 ${info.mtimeMs}）`,
      }
    }
    if (item.ctimeMs !== undefined && item.ctimeMs > 0 && Math.abs(info.ctimeMs - item.ctimeMs) > RECHECK_MTIME_TOLERANCE_MS) {
      return { itemId: item.itemId, path: item.path, reason: 'changed', message: '执行前复核：状态变更时间已变化' }
    }
    return undefined
  }
}

/** 运行中的进程（executable/commandline）；失败返回 unknown，skipIfInUse 按占用处理。 */
export interface RunningProcInfo { exe: string; cmd: string }

/** 将 PowerShell/WMI 输出解析为进程列表；失败、空输出或结构异常均返回 null（未知），不能伪装成“无进程”。 */
export function parseRunningProcessesResult(result: { ok: boolean; stdout: string }): RunningProcInfo[] | null {
  if (!result.ok || !result.stdout.trim()) return null
  try {
    const parsed: unknown = JSON.parse(result.stdout)
    const list = Array.isArray(parsed) ? parsed : [parsed]
    if (!list.length || list.some((entry) => !entry || typeof entry !== 'object' || Array.isArray(entry))) return null
    const items = list.map((entry: any) => ({ exe: String(entry?.ExecutablePath ?? ''), cmd: String(entry?.CommandLine ?? '') }))
    // JSON 对象结构合法但完全没有可用字段，属于探测结果不完整而非“无进程”。
    if (items.every((item) => !item.exe && !item.cmd)) return null
    return items
  } catch {
    return null
  }
}

let processCache: { at: number; items: RunningProcInfo[] | null } | undefined
async function runningProcesses(forceRefresh = false): Promise<RunningProcInfo[] | null> {
  const now = Date.now()
  if (!forceRefresh && processCache && now - processCache.at < 1500) return processCache.items
  const result = await powershell(
    "Get-CimInstance Win32_Process | Select-Object ExecutablePath,CommandLine | ConvertTo-Json -Compress",
    { timeout: 4000, maxBuffer: 8 * 1024 * 1024 },
  )
  const items = parseRunningProcessesResult(result)
  processCache = { at: now, items }
  return items
}

function normalizeForMatch(value: string): string {
  return value.replace(/\//g, '\\').toLowerCase().replace(/\\+$/, '')
}

/** 是否有运行中进程的可执行文件或命令行位于目标路径内（目录/文件） */
async function isProcessUsing(target: string, forceRefresh = false): Promise<boolean> {
  const needle = normalizeForMatch(target)
  if (!needle) return false
  const processes = await runningProcesses(forceRefresh)
  // 进程探测不可用（PowerShell/WMI 失败、输出异常）时按“可能占用”处理：skipIfInUse 宁可漏清不可误删
  if (!processes) return true
  for (const proc of processes) {
    const exe = normalizeForMatch(proc.exe)
    if (exe && (exe === needle || exe.startsWith(needle + '\\'))) return true
    const cmd = normalizeForMatch(proc.cmd)
    if (cmd && cmd.includes(needle)) return true
  }
  return false
}
/** 路径本身是否为符号链接/联接点（不存在或权限不足时返回 false） */
async function isLinkPath(target: string): Promise<boolean> {
  try {
    return (await lstat(target)).isSymbolicLink()
  } catch {
    return false
  }
}

/** 尽力探测文件是否被独占（EBUSY/EAGAIN）；权限不足不当作占用 */
async function isFileBusy(target: string): Promise<boolean> {
  try {
    const handle = await open(target, 'r+')
    await handle.close()
    return false
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'EBUSY' || code === 'EAGAIN') return true
    return false
  }
}

/** 链接祖先检查（同一目录只查一次） */
async function linkAncestorOf(target: string, stopAt: string, cache: Map<string, string | undefined>): Promise<string | undefined> {
  const dir = target.replace(/[\\/][^\\/]*$/, '')
  if (cache.has(dir)) return cache.get(dir)
  let found: string | undefined
  try {
    found = await findLinkAncestor(target, stopAt)
  } catch {
    found = undefined
  }
  cache.set(dir, found)
  return found
}

/** 目标本身是否为符号链接/联接点 */
async function isLink(target: string): Promise<boolean> {
  try {
    const info = await lstat(target)
    return info.isSymbolicLink()
  } catch {
    return false
  }
}
