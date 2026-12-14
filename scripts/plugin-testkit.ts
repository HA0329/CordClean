/**
 * CordClean 插件包本地测试套件（v0.13.0）——只读检查 + 暂存演练，不执行插件代码、不安装依赖。
 *
 * 用途：v2 插件作者 / AI 工坊生成后的快速自检。
 *   pnpm plugin:test <插件包目录> [--json] [--no-stage]
 *
 * 检查项：
 * 1. 清单（plugin.json）契约与宿主版本兼容性（与安装端同一套 validatePluginManifest / inspectPluginPackage）；
 * 2. 入口静态契约（apply/name、inject、危险 API、依赖声明）；
 * 3. 包内全部 .mjs/.js 源码的静态契约与相对导入可解析性（client/ 页面脚本除外）；
 * 4. 暂存演练：调用 stagePluginPackage 的真实复制/路径/限额校验（写到临时目录后清理，不执行代码、不安装依赖、不落盘到正式 plugins）。
 *
 * 边界：静态检查不等于运行时沙箱、安全认证或安装授权；最终安装仍需人工审阅与宿主校验。
 */
import { readFileSync } from 'node:fs'
import { lstat, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkPluginSource, validatePluginRelativeImports, type PluginManifest, type PluginManifestIssue } from '@cordclean/shared'
import { PluginInstallError, inspectPluginPackage, stagePluginPackage } from '@cordclean/core'

export interface PluginTestkitOptions {
  /** 宿主版本；默认读取仓库根 package.json 的 version */
  appVersion?: string
  /** 是否执行暂存演练（默认 true）。关闭后只做不落盘的清单/源码检查。 */
  stage?: boolean
}

export interface PluginTestkitReport {
  ok: boolean
  sourceDir: string
  appVersion: string
  manifest?: PluginManifest
  errors: PluginManifestIssue[]
  warnings: PluginManifestIssue[]
  checks: string[]
  files?: { count: number; bytes: number; scripts: string[] }
  stagePerformed: boolean
}

function repoVersion(): string {
  try {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version?: string }
    return String(pkg.version ?? '0.0.0')
  } catch {
    return '0.0.0'
  }
}

async function readPackageFiles(sourceDir: string): Promise<{ files: Array<{ path: string; content: string; bytes: number }>; symlinks: string[] }> {
  const files: Array<{ path: string; content: string; bytes: number }> = []
  const symlinks: string[] = []
  async function walk(dir: string, prefix: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      const abs = path.join(dir, entry.name)
      const rel = prefix ? prefix + '/' + entry.name : entry.name
      const info = await lstat(abs)
      if (info.isSymbolicLink()) { symlinks.push(rel); continue }
      if (info.isDirectory()) { await walk(abs, rel); continue }
      if (!info.isFile()) continue
      const bytes = info.size
      let content = ''
      if (/\.(mjs|js|cjs)$/i.test(entry.name) && bytes <= 2 * 1024 * 1024) {
        content = await readFile(abs, 'utf8')
      }
      files.push({ path: rel, content, bytes })
    }
  }
  await walk(sourceDir, '')
  return { files, symlinks }
}

/** 执行一次完整检查（不抛错；所有问题汇总到 errors/warnings）。 */
export async function runPluginTestkit(sourceDir: string, options: PluginTestkitOptions = {}): Promise<PluginTestkitReport> {
  const appVersion = String(options.appVersion ?? repoVersion())
  const report: PluginTestkitReport = {
    ok: false,
    sourceDir: path.resolve(sourceDir),
    appVersion,
    errors: [],
    warnings: [],
    checks: [],
    stagePerformed: false,
  }
  const pushIssues = (target: PluginManifestIssue[], seen: Set<string>, issues: PluginManifestIssue[]): void => {
    for (const issue of issues) {
      const key = issue.code + '\u0000' + issue.message
      if (seen.has(key)) continue
      seen.add(key)
      target.push(issue)
    }
  }
  const errorSeen = new Set<string>()
  const warningSeen = new Set<string>()

  // ① 清单 + 兼容 + 入口静态契约（与安装端同一函数）
  const review = await inspectPluginPackage({ sourceDir: report.sourceDir, appVersion })
  pushIssues(report.errors, errorSeen, review.errors)
  pushIssues(report.warnings, warningSeen, review.warnings)
  report.manifest = review.manifest
  report.checks.push('manifest + compatibility + entry static contract')

  // ② 包内全部脚本静态检查 + 相对导入解析
  try {
    const { files, symlinks } = await readPackageFiles(report.sourceDir)
    report.files = { count: files.length, bytes: files.reduce((sum, file) => sum + file.bytes, 0), scripts: files.filter((file) => /\.(mjs|js|cjs)$/i.test(file.path)).map((file) => file.path) }
    for (const link of symlinks) {
      pushIssues(report.errors, errorSeen, [{ code: 'package-symlink', message: `插件包不允许包含符号链接/联接点：${link}` }])
    }
    const manifest = report.manifest
    if (manifest) {
      // 入口由 inspect 检查；这里检查其余包内脚本，避免重复报同一入口错误。
      for (const file of files) {
        if (!/\.(mjs|js)$/i.test(file.path) || file.path.startsWith('client/')) continue
        if (file.path === manifest.entry) continue
        const check = checkPluginSource(file.content, {
          mode: 'native',
          allowRelativeImports: true,
          dependencies: manifest.dependencies ?? {},
        })
        for (const message of check.errors) pushIssues(report.errors, errorSeen, [{ code: `source-check:${file.path}`, message }])
        for (const message of check.warnings) pushIssues(report.warnings, warningSeen, [{ code: `source-warning:${file.path}`, message }])
      }
      const scriptFiles = files.filter((file) => /\.(mjs|js)$/i.test(file.path) && file.content)
      const relativeErrors = validatePluginRelativeImports(scriptFiles.map((file) => ({ path: file.path, content: file.content })))
      for (const message of relativeErrors) pushIssues(report.errors, errorSeen, [{ code: 'relative-import', message }])
    }
    report.checks.push('all package scripts static contract + relative imports')
  } catch (error) {
    pushIssues(report.errors, errorSeen, [{ code: 'file-scan-failed', message: `读取插件包失败：${(error as Error).message}` }])
  }

  // ③ 暂存演练（真实复制 + 路径/文件数/体积/入口复核；不执行插件代码、不安装依赖）
  if (options.stage !== false) {
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'cordclean-plugin-testkit-'))
    try {
      const pluginsDir = path.join(tempRoot, 'plugins')
      await stagePluginPackage({ pluginsDir, sourceDir: report.sourceDir, appVersion })
      report.stagePerformed = true
      report.checks.push('staging dry-run (copy/limits/path validation only)')
    } catch (error) {
      const issues = error instanceof PluginInstallError ? error.issues : [{ code: 'stage-failed', message: (error as Error).message }]
      pushIssues(report.errors, errorSeen, issues.length ? issues : [{ code: 'stage-failed', message: (error as Error).message }])
    } finally {
      await rm(tempRoot, { recursive: true, force: true }).catch(() => {})
    }
  }

  report.ok = report.errors.length === 0
  return report
}

/** 人类可读的报告（CLI 使用）。 */
export function formatPluginTestkitReport(report: PluginTestkitReport): string {
  const lines: string[] = []
  lines.push(`CordClean plugin testkit · 宿主 ${report.appVersion} · ${report.sourceDir}`)
  if (report.manifest) {
    lines.push(`插件：${report.manifest.id} v${report.manifest.version} · ${report.manifest.kind} · ${report.manifest.client?.mode === 'page' ? `client=${report.manifest.client.entry}${report.manifest.client.nav ? ` nav=${JSON.stringify(report.manifest.client.nav)}` : ''}` : '无独立页面'}`)
  }
  if (report.files) lines.push(`文件：${report.files.count} 个 · ${report.files.bytes} 字节`)
  lines.push('检查：' + report.checks.join(' / '))
  lines.push(`结果：${report.ok ? '通过（可继续到宿主安装前人工审阅）' : '未通过'}`)
  for (const issue of report.errors) lines.push(`  ✗ [${issue.code}] ${issue.message}`)
  for (const issue of report.warnings) lines.push(`  ! [${issue.code}] ${issue.message}`)
  lines.push('说明：本工具只做静态检查与暂存演练，不执行插件代码、不安装依赖；通过不等于运行时沙箱、安全认证或安装授权。')
  return lines.join('\n')
}
