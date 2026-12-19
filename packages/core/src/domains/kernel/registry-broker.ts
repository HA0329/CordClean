/**
 * v0.24.0：可信内置 B 类 worker 的注册表/备份宿主 broker。
 * 仅由 PluginManagerService 在 record.builtinWorker.allowRegistryBroker=true 时调用；
 * worker 内 @cordclean/utils 的 reg/powershell/ensureBackupDir 经注入桥发到这里在宿主执行。
 * 这是可信代码的宿主代理与审计边界，不是把注册表操作当作不可信输入的安全沙箱；
 * 仍限制 reg 子命令为 query/export/delete/add，脚本长度受限，超时沿用 utils。
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { powershell, reg } from '@cordclean/utils'
import type { CommandOptions } from '@cordclean/utils'

const ALLOWED_REG_COMMANDS = new Set(['query', 'export', 'delete', 'add'])
const MAX_POWERSHELL_CHARS = 120_000

function asString(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`registry broker: 参数 ${name} 必须是非空字符串`)
  return value
}

function asOptions(value: unknown): CommandOptions {
  if (!value || typeof value !== 'object') return {}
  const input = value as Record<string, unknown>
  const options: CommandOptions = {}
  if (typeof input.timeout === 'number' && Number.isFinite(input.timeout)) options.timeout = Math.min(300_000, Math.max(1000, input.timeout))
  if (typeof input.maxBuffer === 'number' && Number.isFinite(input.maxBuffer)) options.maxBuffer = Math.min(64 * 1024 * 1024, Math.max(1024, input.maxBuffer))
  if (typeof input.cwd === 'string' && input.cwd) options.cwd = input.cwd
  return options
}

/** 执行一次宿主注册表/备份 broker 方法；未知方法/非法参数直接拒绝。 */
export async function callRegistryBroker(method: string, args: unknown[]): Promise<unknown> {
  switch (method) {
    case 'reg': {
      const regArgs = args[0]
      if (!Array.isArray(regArgs) || regArgs.length === 0 || regArgs.some((item) => typeof item !== 'string')) throw new Error('registry broker: reg 参数必须是字符串数组')
      const command = String(regArgs[0]).toLowerCase()
      if (!ALLOWED_REG_COMMANDS.has(command)) throw new Error(`registry broker: 不允许的 reg 子命令 ${command}`)
      if (regArgs.length > 16) throw new Error('registry broker: reg 参数过多')
      return reg(regArgs as string[], asOptions(args[1]))
    }
    case 'powershell': {
      const script = asString(args[0], 'script')
      if (script.length > MAX_POWERSHELL_CHARS) throw new Error('registry broker: PowerShell 脚本过长')
      return powershell(script, asOptions(args[1]))
    }
    case 'backup.ensureDir': {
      const dir = asString(args[0], 'dir')
      await fs.mkdir(path.resolve(dir), { recursive: true })
      return true
    }
    default:
      throw new Error(`registry broker: 不支持的方法 ${method}`)
  }
}
