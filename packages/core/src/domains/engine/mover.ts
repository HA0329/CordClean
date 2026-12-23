/**
 * 大文件「搬家」：把文件移动到目标盘/目标目录（不删除数据）。
 *
 * 安全约束：
 * - 文件跨盘搬家走复制 → 校验 → 删源；目录仅支持同盘 rename（可选创建目录联接）；
 * - 每个源路径都必须通过路径策略检查（与删除同一套辖区规则）；
 * - 目标必须是绝对路径，解析真实路径后不得位于受保护目录；目标与源相同则跳过；
 * - 冲突时自动加后缀，绝不覆盖（文件复制使用 COPYFILE_EXCL 原子占位）；
 * - 复制后校验字节数，成功才删除源；仅源文件仍存在时清理失败目标，删源后保留幸存副本；
 * - 自动还原失败时必须如实报告目标位置，禁止把唯一幸存副本当半成品删除。
 *
 * 注意：这是「移动」，不是删除。它不签发 CleanTicket；源文件删除经
 * 执行器内部通道（reason=mover-source，仍要求路径在允许清理范围内），
 * 因此不会计入清理历史，空间变化靠前后磁盘可用量观察。
 */
import { constants } from 'node:fs'
import { copyFile, mkdir, realpath, rename, stat, symlink, unlink } from 'node:fs/promises'
import path from 'node:path'
import { folderSize } from '@cordclean/utils'

export interface MoveFileRequest {
  /** 要移动的文件绝对路径 */
  paths: string[]
  /** 目标目录（绝对路径） */
  targetDir: string
}

export interface MoveFileOutcome {
  moved: Array<{ from: string; to: string; bytes: number }>
  failed: Array<{ path: string; error: string }>
  freedBytes: number
}

export interface MoveFileOptions {
  /** 路径策略检查（与清理使用同一套辖区/保护目录规则） */
  check: (target: string) => { allowed: boolean; reason?: string }
  /** 目标目录是否受保护（系统/用户重要目录）；受保护目录禁止作为搬家目标 */
  isProtected?: (target: string) => boolean
  /** 最大并发（默认 4） */
  concurrency?: number
  /** 移动后是否在原位置创建符号链接（失败会自动还原） */
  link?: boolean
  /**
   * 可选：复制成功后删除源文件的统一出口（内核传执行器 deleteInternal，
   * reason=mover-source）；缺省时模块内 unlink。
   */
  deleteSource?: (target: string) => Promise<{ ok: boolean; error?: string }>
}

function absolute(value: string): boolean {
  return /^[a-zA-Z]:[\\/]/.test(value) || value.startsWith('\\\\')
}

/** 校验目标目录：绝对路径、非 UNC/设备路径、非盘符根、未受保护 */
function validateTargetDir(raw: string, isProtected?: (target: string) => boolean): string {
  if (!absolute(raw)) throw new Error('目标目录必须是绝对路径')
  const target = path.resolve(raw)
  if (target.startsWith('\\\\')) throw new Error('目标目录不支持网络共享路径（UNC）')
  if (target.startsWith('\\\\.\\') || target.startsWith('\\\\?\\')) throw new Error('目标目录不支持设备路径')
  if (/^[a-zA-Z]:\\?$/.test(target)) throw new Error('目标目录不能是盘符根目录')
  if (isProtected?.(target)) throw new Error('目标目录位于受保护目录，不能作为搬家目标')
  return target
}

function isSubPathOf(child: string, parent: string): boolean {
  const c = child.toLowerCase().replace(/[\\/]+$/, '')
  const p = parent.toLowerCase().replace(/[\\/]+$/, '')
  return c === p || c.startsWith(p + '\\')
}

/** 目录搬家的候选目标保留表：避免同一进程内两个并发目录同时选中同一路径。 */
const reservedDirectoryTargets = new Set<string>()

function targetLockKey(target: string): string {
  return process.platform === 'win32' ? target.toLowerCase() : target
}

/** 为目录领取一个当前未被占用、未被其他并发搬家保留的目标路径。 */
async function claimDirectoryTarget(dir: string, name: string): Promise<string> {
  const ext = path.extname(name)
  const base = name.slice(0, name.length - ext.length)
  for (let index = 0; index < 1000; index++) {
    const candidate = index === 0 ? path.join(dir, name) : path.join(dir, `${base} (${index})${ext}`)
    const key = targetLockKey(candidate)
    if (reservedDirectoryTargets.has(key)) continue
    reservedDirectoryTargets.add(key)
    try {
      await stat(candidate)
      reservedDirectoryTargets.delete(key)
    } catch {
      return candidate
    }
  }
  throw new Error('目标目录中存在过多同名文件')
}

/** 用 COPYFILE_EXCL 原子占位并复制文件；遇到同名冲突自动尝试下一个后缀，绝不覆盖。 */
async function copyExclusive(source: string, dir: string, name: string): Promise<string> {
  const ext = path.extname(name)
  const base = name.slice(0, name.length - ext.length)
  for (let index = 0; index < 1000; index++) {
    const candidate = index === 0 ? path.join(dir, name) : path.join(dir, `${base} (${index})${ext}`)
    try {
      await copyFile(source, candidate, constants.COPYFILE_EXCL)
      return candidate
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'EEXIST') continue
      throw error
    }
  }
  throw new Error('目标目录中存在过多同名文件')
}

/** 移动一批文件；逐个处理，失败不影响其他文件 */
export async function moveFiles(request: MoveFileRequest, options: MoveFileOptions): Promise<MoveFileOutcome> {
  const outcome: MoveFileOutcome = { moved: [], failed: [], freedBytes: 0 }
  const requestedTargetDir = validateTargetDir(request.targetDir, options.isProtected)
  // 在 mkdir 之前先沿“最近已存在祖先”解析真实路径，避免经 junction 在受保护目录内先建出新目录再报错。
  let previewRealTarget = await realpath(requestedTargetDir).catch(() => '')
  if (!previewRealTarget) {
    let existing = path.dirname(requestedTargetDir)
    while (existing && existing !== path.dirname(existing)) {
      const realExisting = await realpath(existing).catch(() => '')
      if (realExisting) {
        previewRealTarget = path.join(realExisting, path.relative(existing, requestedTargetDir))
        break
      }
      existing = path.dirname(existing)
    }
  }
  if (previewRealTarget && options.isProtected?.(previewRealTarget)) throw new Error('目标目录位于受保护目录，不能作为搬家目标')
  await mkdir(requestedTargetDir, { recursive: true })
  // NTFS junction/符号链接必须按解析后的真实目录再次检查；仅看用户输入字符串会被“无害路径 → 受保护目录”绕过。
  const targetDir = await realpath(requestedTargetDir)
  if (options.isProtected?.(targetDir)) throw new Error('目标目录位于受保护目录，不能作为搬家目标')

  const queue = [...new Set(request.paths.map((item) => path.resolve(item)))]
  queue.sort((a, b) => a.length - b.length) // 先移动浅层路径，避免先动子项导致父项失败
  const limit = Math.max(1, Math.min(8, options.concurrency ?? 4))

  const runOne = async (source: string) => {
    try {
      const policy = options.check(source)
      if (!policy.allowed) throw new Error(policy.reason ? `路径被策略保护：${policy.reason}` : '路径被策略保护')
      if (!absolute(source)) throw new Error('源路径必须是绝对路径')
      const info = await stat(source)
      if (!info.isFile() && !info.isDirectory()) throw new Error('只支持移动文件或目录')
      const canonicalSource = await realpath(source).catch(() => source)
      const removeSource = async (target: string): Promise<void> => {
        if (!options.deleteSource) {
          await unlink(target)
          return
        }
        const result = await options.deleteSource(target)
        if (!result.ok) throw new Error(result.error ?? '删除源文件失败')
      }
      if (path.dirname(canonicalSource).toLowerCase() === targetDir.toLowerCase()) {
        throw new Error('目标目录与源目录相同')
      }
      // 目录：仅支持同盘重命名（原子、快、可回滚）；跨盘目录搬家先拒绝，避免半复制
      if (info.isDirectory()) {
        if (isSubPathOf(targetDir, canonicalSource)) throw new Error('目标目录不能位于源目录内部')
        const sameVolume = path.parse(source).root.toLowerCase() === path.parse(targetDir).root.toLowerCase()
        if (!sameVolume) throw new Error('目录跨盘搬家暂不支持（请先手动复制到目标盘）')
        const dirBytes = (await folderSize(source, { maxEntries: 100_000 }).catch(() => ({ bytes: info.size }))).bytes
        const dirTarget = await claimDirectoryTarget(targetDir, path.basename(source))
        try {
          await rename(source, dirTarget)
          if (options.link) {
            try {
              await symlink(dirTarget, source, 'junction')
            } catch (error) {
              try {
                await rename(dirTarget, source)
              } catch (rollbackError) {
                throw new Error(
                  `目录联接创建失败，且自动还原失败；目录现在位于目标位置：${dirTarget}（链接错误：${error instanceof Error ? error.message : String(error)}；还原错误：${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}）`,
                )
              }
              throw new Error('目录联接创建失败，已还原目录：' + (error instanceof Error ? error.message : String(error)))
            }
          }
          outcome.moved.push({ from: source, to: dirTarget, bytes: dirBytes })
          if (path.parse(source).root.toLowerCase() !== path.parse(dirTarget).root.toLowerCase()) {
            outcome.freedBytes += dirBytes
          }
        } finally {
          reservedDirectoryTargets.delete(targetLockKey(dirTarget))
        }
        return
      }

      const target = await copyExclusive(source, targetDir, path.basename(source))
      let sourceGone = false
      try {
        const copied = await stat(target)
        if (copied.size !== info.size) throw new Error('复制后大小不一致')
        await removeSource(source)
        sourceGone = true
        if (options.link) {
          try {
            await symlink(target, source, 'file')
          } catch (error) {
            // 链接创建失败（常见于未开启开发者模式）：先还原源文件。只有源文件确实恢复成功后才删除目标副本；
            // 若还原失败，绝不能把此时唯一幸存的目标副本删掉。
            let restored = false
            let restoreError: unknown
            try {
              await copyFile(target, source, constants.COPYFILE_EXCL)
              restored = true
            } catch (error) {
              restoreError = error
            }
            if (!restored) {
              throw new Error(
                `符号链接创建失败，且还原源文件失败；原文件仍保存在目标位置：${target}（链接错误：${error instanceof Error ? error.message : String(error)}；还原错误：${restoreError instanceof Error ? restoreError.message : String(restoreError)}）`,
              )
            }
            try {
              await unlink(target)
            } catch (cleanupError) {
              throw new Error(
                `符号链接创建失败，已还原原文件，但目标副本未能清理：${target}（${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}）`,
              )
            }
            throw new Error('符号链接创建失败，已还原原文件：' + (error instanceof Error ? error.message : String(error)))
          }
        }
      } catch (error) {
        // 复制/校验失败时源文件仍在，可安全清理半成品目标；一旦源文件已删除（或无法确认还在），
        // 必须保留目标作为幸存副本，交由上层如实报告，绝不能制造双丢。
        if (!sourceGone) {
          let sourceStillExists = true
          try {
            await stat(source)
          } catch (statError) {
            if ((statError as NodeJS.ErrnoException)?.code === 'ENOENT') sourceStillExists = false
          }
          if (sourceStillExists) await unlink(target).catch(() => undefined)
        }
        throw error
      }
      outcome.moved.push({ from: source, to: target, bytes: info.size })
      // 同盘移动不释放空间；只有跨盘时才计入 freedBytes
      if (path.parse(source).root.toLowerCase() !== path.parse(targetDir).root.toLowerCase()) {
        outcome.freedBytes += info.size
      }
    } catch (error) {
      outcome.failed.push({ path: source, error: error instanceof Error ? error.message : String(error) })
    }
  }

  let cursor = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (cursor < queue.length) {
        const index = cursor++
        await runOne(queue[index])
      }
    }),
  )
  return outcome
}
