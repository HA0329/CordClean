import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs'
import path from 'node:path'

export interface TicketLedgerRecord {
  nonce: string
  ticketId: string
  expiresAt: number
  consumedAt: number
}

export type TicketLedgerConsumeResult =
  | { ok: true }
  | { ok: false; reason: 'replay' | 'ledger-unavailable'; message: string }

/**
 * 一次性删除令牌的持久化消费账本（v0.8.0）。
 *
 * - 追加写入 `dataDir/audit/ticket-consumed.jsonl`，每条记录 fsync 后才报告消费成功；
 * - 进程重启后重新加载，已消费的 nonce 仍会被拒绝（跨重启防重放）；
 * - 账本损坏/不可写时 fail-closed：新票据也无法被消费，避免“审计坏了就静默放行”；
 * - 只保存 nonce/票据 id/过期与消费时间，不保存待删除文件路径；
 * - 过期记录不再用于拒绝（过期校验本身由票据 TTL 负责），避免账本无限影响旧票据。
 *
 * 边界：桌面端为单实例运行；本账本防跨重启重放，不声称提供多进程并发事务锁。
 */
export class TicketLedger {
  readonly file: string
  private readonly consumed = new Map<string, number>()
  private loadError?: string

  constructor(dataDir: string) {
    this.file = path.join(dataDir, 'audit', 'ticket-consumed.jsonl')
    this.load()
  }

  private load(): void {
    let text: string
    try {
      text = readFileSync(this.file, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
      this.loadError = `无法读取删除授权审计账本：${(error as Error).message}`
      return
    }
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      if (!line.trim()) continue
      try {
        const record = JSON.parse(line) as Partial<TicketLedgerRecord>
        if (
          typeof record.nonce !== 'string' || !record.nonce ||
          typeof record.expiresAt !== 'number' || !Number.isFinite(record.expiresAt) ||
          typeof record.ticketId !== 'string' || !record.ticketId ||
          typeof record.consumedAt !== 'number' || !Number.isFinite(record.consumedAt)
        ) {
          throw new Error('字段缺失或类型错误')
        }
        this.consumed.set(record.nonce, record.expiresAt)
      } catch (error) {
        this.loadError = `删除授权审计账本第 ${index + 1} 行损坏：${(error as Error).message}`
        return
      }
    }
  }

  has(nonce: string, now = Date.now()): boolean {
    const expiresAt = this.consumed.get(nonce)
    if (expiresAt === undefined) return false
    if (expiresAt < now) {
      this.consumed.delete(nonce)
      return false
    }
    return true
  }

  /**
   * 检查并持久化消费记录。若写入失败，不把 nonce 记入内存，也不返回 ok。
   * 同步执行：调用方（执行器）在第一个 await 之前完成，保持进程内原子性。
   */
  consume(record: TicketLedgerRecord): TicketLedgerConsumeResult {
    if (this.loadError) {
      return { ok: false, reason: 'ledger-unavailable', message: this.loadError }
    }
    if (this.has(record.nonce, record.consumedAt)) {
      return { ok: false, reason: 'replay', message: '令牌已被使用过（持久化审计账本命中重放），拒绝执行' }
    }
    try {
      mkdirSync(path.dirname(this.file), { recursive: true })
      const fd = openSync(this.file, 'a')
      try {
        writeSync(fd, JSON.stringify(record) + '\n', null, 'utf8')
        fsyncSync(fd)
      } finally {
        closeSync(fd)
      }
    } catch (error) {
      return { ok: false, reason: 'ledger-unavailable', message: `无法持久化删除授权消费记录，已拒绝执行：${(error as Error).message}` }
    }
    this.consumed.set(record.nonce, record.expiresAt)
    return { ok: true }
  }
}
