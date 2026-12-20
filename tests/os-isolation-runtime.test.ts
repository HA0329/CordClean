/**
 * v0.28.0 OS 级隔离生产运行时验收（Windows）：
 * - 外部 v2 cleaner/widget/active 在 os-sandbox（独立受限子进程）中运行，协议/RPC/任务/UI 与 worker 对齐；
 * - 写/删边界：仅每插件 sandbox work 目录可写；outside 写/删被拒；读允许（已知残余，如实断言）；
 * - 环境变量最小白名单（不泄露 DEEPSEEK_API_KEY 等）；
 * - Job 终止回收（禁用后延迟写入不生效）；
 * - ACL 授予/撤销幂等；required helper 缺失 fail-closed；auto 缺失回退 worker；
 * - 限制：不是完整 OS 沙箱（读、网络、Node 子进程等残余，见 docs/os-isolation-runtime.md）。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import {
  capabilitySidForDirectory,
  grantOsSandboxAcl,
  osSandboxLayout,
  resolveOsSandboxHelperPath,
  resolveOsSandboxPolicy,
  revokeOsSandboxAcl,
} from '../packages/core/src/domains/kernel/os-sandbox.ts'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-os-sandbox-'))
const isWindows = process.platform === 'win32'
let helperPath: string | undefined

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

beforeAll(() => {
  if (!isWindows) return
  // 最新 helper 可能尚未随最近代码编译；测试前编译一次（csc 来自 .NET Framework）
  if (!resolveOsSandboxHelperPath()) {
    execFileSync(process.execPath, [path.join(process.cwd(), 'scripts', 'build-os-sandbox.mjs')], { cwd: process.cwd(), stdio: 'pipe' })
  }
  helperPath = resolveOsSandboxHelperPath()
})

function writePackage(dataDir: string, id: string, kind: 'cleaner' | 'widget' | 'active', code: string, fsRoots: string[] = []): string {
  const dir = path.join(dataDir, 'plugins', id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'plugin.json'), JSON.stringify({
    id,
    name: `OS 沙箱测试 ${id}`,
    version: '1.0.0',
    description: 'os sandbox runtime test',
    apiVersion: 2,
    engines: { cordclean: '>=0.18.0 <1.0.0' },
    kind,
    entry: 'index.mjs',
    client: { mode: 'declarative' },
    permissions: { services: kind === 'cleaner' ? ['cleaner', 'pathPolicy', 'system'] : ['ui'], fsRoots, network: false, subprocess: false },
  }, null, 2), 'utf8')
  writeFileSync(path.join(dir, 'index.mjs'), code, 'utf8')
  return dir
}

async function boot(name: string, prepare: (dataDir: string) => void): Promise<{ app: App; dataDir: string }> {
  const dataDir = path.join(root, name)
  mkdirSync(dataDir, { recursive: true })
  prepare(dataDir)
  const app = await createApp({ dataDir, manifest: [], logger: false } as any)
  return { app, dataDir }
}

function withEnv<T>(patch: Record<string, string | undefined>, run: () => Promise<T> | T): Promise<T> {
  const previous: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(patch)) {
    previous[key] = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  return Promise.resolve().then(run).finally(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
}

function icaclsOutput(dir: string): string {
  const result = spawnSync('icacls.exe', [dir], { encoding: 'utf8', windowsHide: true })
  return (result.stdout ?? '') + (result.stderr ?? '')
}

/** 把测试文件的 DACL 改成仅当前用户显式 FullControl（去掉从 work 继承的能力 SID ACE），用来验证 DSH 的 FILE_DELETE_CHILD 拒绝。 */
function protectFileDacl(file: string): void {
  const script = path.join(root, 'protect-file-dacl.ps1')
  if (!existsSync(script)) {
    writeFileSync(
      script,
      [
        'param([string]$Path)',
        '$me = [System.Security.Principal.WindowsIdentity]::GetCurrent().User',
        '$newRule = New-Object System.Security.AccessControl.FileSystemAccessRule($me, [System.Security.AccessControl.FileSystemRights]::FullControl, [System.Security.AccessControl.AccessControlType]::Allow)',
        '$sec = New-Object System.Security.AccessControl.FileSecurity',
        '$sec.SetAccessRuleProtection($true, $false)',
        '$sec.AddAccessRule($newRule)',
        '[System.IO.File]::SetAccessControl($Path, $sec)',
      ].join('\n'),
      'utf8',
    )
  }
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, file], {
    encoding: 'utf8',
    windowsHide: true,
  })
  expect(result.status, result.stderr || result.stdout).toBe(0)
}

describe.skipIf(!isWindows)('OS 级隔离生产运行时（Windows）', () => {
  it('helper ACL（DSH）：授予/撤销幂等，能力 SID + world FILE_DELETE_CHILD 拒绝 + Low 标签', () => {
    expect(helperPath).toBeTruthy()
    const dataDir = path.join(root, 'acl-test', 'data')
    const layout = osSandboxLayout(dataDir, 'external:acl-probe')
    mkdirSync(layout.workDir, { recursive: true })
    mkdirSync(layout.tempDir, { recursive: true })
    mkdirSync(path.join(layout.workDir, 'sub'), { recursive: true })
    writeFileSync(path.join(layout.workDir, 'sub', 'existing.txt'), 'existing', 'utf8')
    const sid = capabilitySidForDirectory(layout.workDir)
    expect(sid).toMatch(/^S-1-4-\d+-\d+$/)
    grantOsSandboxAcl(helperPath!, layout, sid)
    grantOsSandboxAcl(helperPath!, layout, sid) // 幂等：不产生重复 SID/deny 规则
    const granted = icaclsOutput(layout.workDir)
    expect(granted).toContain(sid)
    expect(granted.split(sid).length - 1).toBe(1)
    // DSH：对 world 显式拒绝 FILE_DELETE_CHILD（icacls 的 DC 位），仅 ContainerInherit；目录后代继承、文件不继承。
    expect((granted.match(/\(CI\)\(DENY\)\(DC\)/g) ?? []).length).toBe(1)
    const grantedSub = icaclsOutput(path.join(layout.workDir, 'sub'))
    expect(grantedSub).toContain(sid)
    expect(grantedSub).toContain('(DENY)(DC)')
    const grantedFile = icaclsOutput(path.join(layout.workDir, 'sub', 'existing.txt'))
    expect(grantedFile).toContain(sid)
    expect(grantedFile).not.toContain('(DENY)')
    revokeOsSandboxAcl(helperPath!, layout, sid)
    const revoked = icaclsOutput(layout.workDir)
    expect(revoked).not.toContain(sid)
    expect(revoked).not.toContain('(DENY)')
    expect(icaclsOutput(path.join(layout.workDir, 'sub'))).not.toContain(sid)
    expect(icaclsOutput(path.join(layout.workDir, 'sub'))).not.toContain('(DENY)')
    expect(resolveOsSandboxPolicy({ CORDCLEAN_OS_SANDBOX: 'off' }).useSandbox).toBe(false)
    expect(resolveOsSandboxPolicy({ CORDCLEAN_OS_SANDBOX: 'required' }).mode).toBe('required')
  }, 30_000)

  it('DSH FILE_DELETE_CHILD 拒绝：无文件级 DELETE 授权时不能借父目录权限删除 work 内文件', async () => {
    expect(helperPath).toBeTruthy()
    const code = `
import fs from 'node:fs'
import path from 'node:path'
export const name = 'os-dsh-delete'
export const kind = 'widget'
export const inject = ['ui']
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command('os-dsh-delete', 'probe', () => {
    const target = path.join(process.cwd(), 'protected.txt')
    try { fs.unlinkSync(target); return { deleted: true } } catch (e) { return { deleted: false, error: String(e && e.code || e) } }
  }))
}
`
    const { app, dataDir } = await boot('dsh-delete', (dir) => writePackage(dir, 'os-dsh-delete', 'widget', code))
    try {
      await withEnv({ CORDCLEAN_OS_SANDBOX: 'required' }, async () => {
        expect(app.ctx.plugins.list().find((item) => item.id === 'external:os-dsh-delete')?.runtime).toBe('os-sandbox')
        const layout = osSandboxLayout(dataDir, 'external:os-dsh-delete')
        const target = path.join(layout.workDir, 'protected.txt')
        writeFileSync(target, 'protected', 'utf8')
        const sid = capabilitySidForDirectory(layout.workDir)
        expect(icaclsOutput(target)).toContain(sid)
        expect(icaclsOutput(target)).toContain('Low Mandatory Level')
        protectFileDacl(target)
        // 文件自身不再授予能力 SID DELETE；此时只能依赖父目录 FILE_DELETE_CHILD，而 DSH deny ACE 正好封死这条路。
        expect(icaclsOutput(target)).not.toContain(sid)
        const result = (await app.ctx.ui.runCommand('external:os-dsh-delete', 'probe', {})) as Record<string, any>
        expect(result.deleted, JSON.stringify(result)).toBe(false)
        expect(['EPERM', 'EACCES']).toContain(result.error)
        expect(existsSync(target)).toBe(true)
        await app.ctx.plugins.disable('external:os-dsh-delete')
        expect(icaclsOutput(layout.workDir)).not.toContain(sid)
        expect(icaclsOutput(layout.workDir)).not.toContain('(DENY)')
      })
    } finally {
      await app.dispose()
    }
  }, 40_000)

  it('外部 widget 在 os-sandbox 子进程运行：RPC 正常、协议不被 console.log 污染、env 最小化、写/删边界生效', async () => {
    expect(helperPath).toBeTruthy()
    const outside = path.join(root, 'boundary-outside')
    mkdirSync(outside, { recursive: true })
    const outsideWrite = path.join(outside, 'must-not-write.txt')
    const sentinel = path.join(outside, 'sentinel.txt')
    writeFileSync(sentinel, 'sentinel', 'utf8')
    const code = `
import fs from 'node:fs'
import path from 'node:path'
export const name = 'os-boundary'
export const kind = 'widget'
export const inject = ['ui']
export function apply(ctx) {
  const fsAny = fs
  ctx.effect(() => ctx.ui.command('os-boundary', 'probe', async () => {
    console.log('noisy plugin stdout: not-json and not base64 %%%')
    const result = {}
    try { fs.writeFileSync(path.join(process.cwd(), 'inside.txt'), 'inside', 'utf8'); result.insideWrite = true } catch (e) { result.insideWrite = false; result.insideError = String(e && e.code || e) }
    try { fs.writeFileSync(${JSON.stringify(outsideWrite)}, 'escape', 'utf8'); result.outsideWrite = true } catch (e) { result.outsideWrite = false; result.outsideWriteError = String(e && e.code || e) }
    try { fsAny['unlink' + 'Sync'](${JSON.stringify(sentinel)}); result.outsideDelete = true } catch (e) { result.outsideDelete = false; result.outsideDeleteError = String(e && e.code || e) }
    try { fs.readFileSync(${JSON.stringify(sentinel)}, 'utf8'); result.outsideRead = true } catch (e) { result.outsideRead = false }
    result.envKey = process.env.DEEPSEEK_API_KEY || null
    result.cwd = process.cwd()
    result.temp = process.env.TEMP || null
    return result
  }))
}
`
    const { app, dataDir } = await boot('boundary', (dir) => writePackage(dir, 'os-boundary', 'widget', code, [outside]))
    try {
      await withEnv({ CORDCLEAN_OS_SANDBOX: 'required', DEEPSEEK_API_KEY: 'sk-os-sandbox-test-secret' }, async () => {
        const plugin = app.ctx.plugins.list().find((item) => item.id === 'external:os-boundary')
        expect(plugin?.status).toBe('active')
        expect(plugin?.runtime).toBe('os-sandbox')
        const result = (await app.ctx.ui.runCommand('external:os-boundary', 'probe', {})) as Record<string, any>
        const layout = osSandboxLayout(dataDir, 'external:os-boundary')
        expect(result.insideWrite).toBe(true)
        expect(result.cwd.toLowerCase()).toBe(layout.workDir.toLowerCase())
        expect(result.temp?.toLowerCase()).toBe(layout.tempDir.toLowerCase())
        expect(result.outsideWrite).toBe(false)
        expect(['EPERM', 'EACCES'].includes(result.outsideWriteError)).toBe(true)
        expect(result.outsideDelete).toBe(false)
        expect(['EPERM', 'EACCES'].includes(result.outsideDeleteError)).toBe(true)
        expect(result.outsideRead).toBe(true) // 已知残余：读未隔离（见文档）
        expect(result.envKey).toBeNull() // 子进程 env 白名单不继承 API Key
        expect(existsSync(outsideWrite)).toBe(false)
        expect(existsSync(sentinel)).toBe(true)
        expect(existsSync(path.join(layout.workDir, 'inside.txt'))).toBe(true)
        const sid = capabilitySidForDirectory(layout.workDir)
        await app.ctx.plugins.disable('external:os-boundary')
        expect(app.ctx.plugins.list().find((item) => item.id === 'external:os-boundary')?.status).toBe('stopped')
        // 禁用/dispose 后 ACL 撤销
        expect(icaclsOutput(layout.workDir)).not.toContain(sid)
      })
    } finally {
      await app.dispose()
    }
  }, 40_000)

  it('Job 终止回收：禁用后插件遗留的延迟写入不会生效（子进程/后代被回收）', async () => {
    expect(helperPath).toBeTruthy()
    const code = `
import fs from 'node:fs'
import path from 'node:path'
export const name = 'os-killer'
export const kind = 'widget'
export const inject = ['ui']
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command('os-killer', 'schedule', async () => {
    setTimeout(() => { try { fs.writeFileSync(path.join(process.cwd(), 'late-marker.txt'), 'alive', 'utf8') } catch {} }, 1500)
    return { scheduled: true }
  }))
}
`
    const { app, dataDir } = await boot('killer', (dir) => writePackage(dir, 'os-killer', 'widget', code))
    try {
      await withEnv({ CORDCLEAN_OS_SANDBOX: 'required' }, async () => {
        expect(app.ctx.plugins.list().find((item) => item.id === 'external:os-killer')?.runtime).toBe('os-sandbox')
        await expect(app.ctx.ui.runCommand('external:os-killer', 'schedule', {})).resolves.toEqual({ scheduled: true })
        const layout = osSandboxLayout(dataDir, 'external:os-killer')
        const marker = path.join(layout.workDir, 'late-marker.txt')
        await app.ctx.plugins.disable('external:os-killer')
        await new Promise((resolve) => setTimeout(resolve, 1900))
        expect(existsSync(marker)).toBe(false)
      })
    } finally {
      await app.dispose()
    }
  }, 40_000)

  it('DSH 先挂起后入 Job：插件派生的分离子进程也在 Job 内，禁用后被回收', async () => {
    expect(helperPath).toBeTruthy()
    const code = `
import path from 'node:path'
import * as cp from 'node:child_process'
export const name = 'os-descendant'
export const kind = 'widget'
export const inject = ['ui']
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command('os-descendant', 'spawn', () => new Promise((resolve) => {
    const marker = path.join(process.cwd(), 'descendant-late.txt')
    const script = 'const fs=require("node:fs");setTimeout(()=>{try{fs.writeFileSync(' + JSON.stringify(marker) + ',"late")}catch{}},1400)'
    try {
      const child = cp.spawn(process.execPath, ['-e', script], { detached: true, stdio: 'ignore' })
      child.unref()
      resolve({ pid: child.pid })
    } catch (e) { resolve({ thrown: String(e && e.code || e) }) }
  })))
}
`
    const { app, dataDir } = await boot('descendant', (dir) => writePackage(dir, 'os-descendant', 'widget', code))
    try {
      await withEnv({ CORDCLEAN_OS_SANDBOX: 'required' }, async () => {
        expect(app.ctx.plugins.list().find((item) => item.id === 'external:os-descendant')?.runtime).toBe('os-sandbox')
        const result = (await app.ctx.ui.runCommand('external:os-descendant', 'spawn', {})) as Record<string, any>
        expect(result.thrown, JSON.stringify(result)).toBeUndefined()
        expect(typeof result.pid).toBe('number')
        const layout = osSandboxLayout(dataDir, 'external:os-descendant')
        const marker = path.join(layout.workDir, 'descendant-late.txt')
        await new Promise((resolve) => setTimeout(resolve, 250))
        await app.ctx.plugins.disable('external:os-descendant')
        await new Promise((resolve) => setTimeout(resolve, 1700))
        expect(existsSync(marker)).toBe(false)
      })
    } finally {
      await app.dispose()
    }
  }, 40_000)

  it('required 且 helper 缺失 → 启用失败（fail-closed，不回退 worker）；auto 且 helper 缺失 → 回退 worker', async () => {
    const code = `export const name = 'os-fallback'\nexport const kind = 'widget'\nexport const inject = ['ui']\nexport function apply(ctx) { ctx.effect(() => ctx.ui.resolve('os-fallback', 'ok', () => 'ok')) }\n`
    const missing = path.join(root, 'no-such-helper', 'os-sandbox-launcher.exe')
    await withEnv({ CORDCLEAN_OS_SANDBOX: 'required', CORDCLEAN_OS_SANDBOX_HELPER: missing }, async () => {
      const { app: requiredApp } = await boot('required-missing', (dir) => writePackage(dir, 'os-fallback', 'widget', code))
      try {
        const plugin = requiredApp.ctx.plugins.list().find((item) => item.id === 'external:os-fallback')
        expect(plugin?.status).toBe('error')
        expect(plugin?.error ?? '').toMatch(/OS 沙箱/)
      } finally {
        await requiredApp.dispose()
      }
    })
    await withEnv({ CORDCLEAN_OS_SANDBOX: 'auto', CORDCLEAN_OS_SANDBOX_HELPER: missing }, async () => {
      const { app: autoApp } = await boot('auto-missing', (dir) => writePackage(dir, 'os-fallback', 'widget', code))
      try {
        // 注意：插件在 createApp 时已按启动时 env 启用；auto 缺失 helper 时回落 worker。
        const plugin = autoApp.ctx.plugins.list().find((item) => item.id === 'external:os-fallback')
        expect(plugin?.status).toBe('active')
        expect(plugin?.runtime).toBe('worker')
        await expect(autoApp.ctx.ui.resolveValue('external:os-fallback', 'ok')).resolves.toBe('ok')
      } finally {
        await autoApp.dispose()
      }
    })
  }, 40_000)

  it('外部 cleaner 在 os-sandbox 中 scan 候选，宿主仍负责唯一删除入口', async () => {
    expect(helperPath).toBeTruthy()
    const targetDir = path.join(root, 'cleaner-target')
    mkdirSync(targetDir, { recursive: true })
    const targetFile = path.join(targetDir, 'junk.log')
    writeFileSync(targetFile, 'hello', 'utf8')
    const code = `
export const name = 'os-cleaner'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system']
export function apply(ctx) {
  const root = ${JSON.stringify(targetDir)}
  ctx.effect(() => ctx.pathPolicy.addRoot(root))
  ctx.cleaner.define({
    id: 'os-cleaner-task', name: 'OS 沙箱清理任务', description: 'sandbox scan', category: 'system', risk: 'safe', defaultSelected: true, targets: [root],
    async scan(scan) {
      scan.reportRoot(root, 'scanned')
      scan.emit({ path: ${JSON.stringify(targetFile)}, kind: 'file', size: 5 })
    },
  })
}
`
    const { app } = await boot('cleaner', (dir) => writePackage(dir, 'os-cleaner', 'cleaner', code, [targetDir]))
    try {
      const plugin = app.ctx.plugins.list().find((item) => item.id === 'external:os-cleaner')
      expect(plugin?.status).toBe('active')
      expect(plugin?.runtime).toBe('os-sandbox')
      const scan = await app.ctx.cleaner.scan({ taskIds: ['os-cleaner-task'] })
      expect(scan.items).toHaveLength(1)
      expect(scan.items[0]?.path.toLowerCase()).toBe(path.resolve(targetFile).toLowerCase())
      expect(scan.tasks[0]?.coverage?.scannedRoots).toBe(1)
      const clean = await app.ctx.cleaner.clean({ itemIds: scan.items.map((item) => item.id), forceQuarantine: true })
      expect(clean.cleaned).toBe(1)
      expect(clean.failed).toBe(0)
      expect(existsSync(targetFile)).toBe(false)
    } finally {
      await app.dispose()
    }
  }, 40_000)
})
