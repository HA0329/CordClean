/**
 * v0.14.0 插件能力边界加固（阶段一）：全包源码静态契约审计。
 *
 * 之前安装端 / 启用时只复核 manifest.entry 一个文件；入口 import 的 helper
 * 即使包含未声明网络 / 直接删除 / 子进程等危险 API，也可能绕过入口检查。
 * 这里对包内全部 .mjs/.js（client/ 页面脚本除外）执行与入口相同的 checkPluginSource，
 * 并校验包内相对导入是否可解析。
 *
 * 边界：仍是静态检查，不是运行时 OS 沙箱；真正拦截 fs/network/subprocess 的能力代理
 * 仍需后续阶段。被加密/拼接/动态加载或运行时才生成的代码无法靠静态扫描覆盖。
 */
import { lstat, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  checkPluginSource,
  validatePluginRelativeImports,
  type PluginManifest,
  type PluginManifestIssue,
} from '@cordclean/shared'

export interface PluginSourceAuditOptions {
  /** 跳过入口文件（调用方已完成入口检查，避免重复报错） */
  skipEntry?: boolean
  /** 单个脚本静态扫描上限；超过则记录警告并跳过（入口体积由安装端单独限制） */
  maxScriptBytes?: number
}

export interface PluginSourceAudit {
  files: string[]
  errors: PluginManifestIssue[]
  warnings: PluginManifestIssue[]
}

const SKIPPED_DIRS = new Set(['node_modules', '.git', '.staging', '.trash'])
const DEFAULT_MAX_SCRIPT_BYTES = 2 * 1024 * 1024

/** 审计插件包内全部服务端脚本；不抛错，所有问题通过 errors/warnings 返回。 */
export async function auditPluginPackageSources(
  packageDir: string,
  manifest: PluginManifest,
  options: PluginSourceAuditOptions = {},
): Promise<PluginSourceAudit> {
  const errors: PluginManifestIssue[] = []
  const warnings: PluginManifestIssue[] = []
  const files: string[] = []
  const maxScriptBytes = options.maxScriptBytes ?? DEFAULT_MAX_SCRIPT_BYTES
  const scripts: Array<{ path: string; content: string; skipCheck: boolean }> = []
  const root = path.resolve(packageDir)

  async function walk(dir: string, prefix: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (SKIPPED_DIRS.has(entry.name)) continue
      const abs = path.join(dir, entry.name)
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name
      const info = await lstat(abs).catch(() => undefined)
      if (!info || info.isSymbolicLink()) continue
      if (info.isDirectory()) {
        await walk(abs, rel)
        continue
      }
      if (!info.isFile() || !/\.(mjs|js)$/i.test(entry.name)) continue
      if (rel.startsWith('client/')) continue
      files.push(rel)
      if (info.size > maxScriptBytes) {
        warnings.push({ code: `script-too-large:${rel}`, message: `脚本 ${rel} 超过 ${maxScriptBytes} 字节，已跳过静态扫描` })
        continue
      }
      // skipEntry 只跳过入口的 checkPluginSource（调用方已做过）；入口仍参与相对导入解析。
      scripts.push({ path: rel, content: await readFile(abs, 'utf8').catch(() => ''), skipCheck: Boolean(options.skipEntry) && rel === manifest.entry })
    }
  }

  await walk(root, '')

  for (const script of scripts) {
    if (script.skipCheck) continue
    if (!script.content.trim()) {
      errors.push({ code: `source-check:${script.path}`, message: `文件 ${script.path}：代码为空` })
      continue
    }
    const check = checkPluginSource(script.content, {
      mode: 'native',
      allowRelativeImports: true,
      dependencies: manifest.dependencies ?? {},
      entryShape: false,
    })
    for (const message of check.errors) errors.push({ code: `source-check:${script.path}`, message: `文件 ${script.path}：${message}` })
    for (const message of check.warnings) warnings.push({ code: `source-warning:${script.path}`, message: `文件 ${script.path}：${message}` })
  }

  for (const message of validatePluginRelativeImports(scripts)) errors.push({ code: 'relative-import', message })

  return { files, errors, warnings }
}
