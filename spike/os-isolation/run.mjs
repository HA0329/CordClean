// CordClean Windows OS 级隔离可行性 spike 入口（独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界）。
// 仅用于 spike 验证与报告生成；不接入生产插件运行时，不承诺完整 OS 沙箱。
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))

/** 参考 DSH workspaceWriteSid：按规范路径派生确定性能力 SID（不授予真实账户）。 */
export function capabilitySidFor(dir) {
  const digest = createHash('sha256').update(dir, 'utf8').digest()
  const a = (digest.readUInt32LE(0) % (2 ** 30 - 1)) + 1
  const b = (digest.readUInt32LE(4) % (2 ** 30 - 1)) + 1
  return `S-1-4-${a}-${b}`
}

function runProcess(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { windowsHide: true, ...options })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      child.kill()
      resolve({ code: -1, stdout, stderr: `${stderr}\n[timeout]` })
    }, options.timeoutMs ?? 90_000)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', (error) => {
      clearTimeout(timer)
      resolve({ code: -1, stdout, stderr: `${stderr}\n${error.message}` })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code: code ?? -1, stdout, stderr })
    })
  })
}

export async function runOsIsolationSpike(options = {}) {
  if (process.platform !== 'win32') {
    throw new Error('OS 级隔离 spike 仅支持 Windows')
  }
  const root = mkdtempSync(path.join(options.tempRoot ?? os.tmpdir(), 'cc-os-isolation-'))
  const allowed = path.join(root, 'allowed')
  const outside = path.join(root, 'outside')
  const lowOnly = path.join(root, 'lowonly')
  mkdirSync(allowed, { recursive: true })
  mkdirSync(outside, { recursive: true })
  mkdirSync(lowOnly, { recursive: true })
  writeFileSync(path.join(outside, 'sentinel.txt'), 'sentinel-outside', 'utf8')

  let connections = 0
  const server = net.createServer((socket) => {
    connections++
    socket.on('data', (chunk) => {
      if (String(chunk).includes('ping')) socket.write('pong')
    })
    socket.on('error', () => {})
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const port = server.address().port

  const capabilitySid = capabilitySidFor(allowed)
  const powershell = resolvePowerShell(options.powershell)
  // 如果从 PowerShell 7 启动 Windows PowerShell 5.1，继承的 PSModulePath 含 PS7 模块路径，
  // 5.1 加载 Microsoft.PowerShell.Security 会失败；这里移除 PS7 路径（不影响 pwsh 自身）。
  const childEnv = { ...process.env }
  if (path.basename(powershell).toLowerCase() === 'powershell.exe' && childEnv.PSModulePath) {
    childEnv.PSModulePath = childEnv.PSModulePath
      .split(';')
      .filter((item) => !/PowerShell[\\/]7/i.test(item))
      .join(';')
  }
  const psScript = path.join(here, 'run-spike.ps1')
  const probeScript = path.join(here, 'probe.mjs')
  const startedAt = Date.now()
  let raw
  try {
    raw = await runProcess(
      powershell,
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        psScript,
        '-Root',
        root,
        '-NodeExe',
        process.execPath,
        '-ProbeScript',
        probeScript,
        '-CapabilitySid',
        capabilitySid,
        '-NetworkPort',
        String(port),
      ],
      { timeoutMs: options.timeoutMs ?? 90_000, env: childEnv },
    )
  } finally {
    server.close()
  }

  let parsed
  let parseError
  try {
    const line = raw.stdout
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean)
      .pop()
    parsed = JSON.parse(line)
  } catch (error) {
    parseError = error.message
    parsed = { ok: false, error: `无法解析 PowerShell 输出：${error.message}` }
  }

  const boundary = parsed.boundary ?? {}
  const sentinelExists = existsSync(path.join(outside, 'sentinel.txt'))
  const checks = {
    powershellOk: parsed.ok === true,
    writeAllowed: boundary.writeAllowed === true,
    deleteAllowed: boundary.deleteAllowed === true,
    writeOutsideDenied: boundary.writeOutsideDenied === true,
    deleteOutsideDenied: boundary.deleteOutsideDenied === true,
    writeLowOnlyDenied: boundary.writeLowOnlyDenied === true,
    readOutsideAllowed: boundary.readOutside === true,
    sentinelStillExists: sentinelExists === true,
    jobKillOnClose: parsed.kill?.markerAbsent === true,
  }
  const passed = Object.values(checks).every(Boolean)

  let cleanupOk = true
  let cleanupError
  try {
    rmSync(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
    if (existsSync(root)) throw new Error('root directory still exists')
  } catch (error) {
    cleanupOk = false
    cleanupError = error.message
  }

  return {
    ok: passed,
    checks,
    cleanupOk,
    cleanupError,
    networkConnections: connections,
    networkAllowed: boundary.networkAllowed === true,
    subprocessNodeAllowed: boundary.subprocessNodeAllowed === true,
    subprocessCommandAllowed: boundary.subprocessCommandAllowed === true,
    boundary,
    kill: parsed.kill ?? null,
    sentinelStillExists: sentinelExists,
    powershell,
    powershellVersion: parsed.powershell ?? null,
    keepAliveSid: parsed.keepAliveSid ?? null,
    keepAliveSidSource: parsed.keepAliveSidSource ?? null,
    capabilitySid,
    elapsedMs: Date.now() - startedAt,
    spawnedBy: 'CordCleanSandboxLauncher.cs (CreateProcessAsUserW/CreateProcessWithTokenW + WRITE_RESTRICTED + Low IL + Job Object)',
    stderr: raw.stderr.trim().slice(0, 2000),
    parseError,
    raw: options.includeRaw ? parsed : undefined,
    root,
  }
}

function resolvePowerShell(explicit) {
  if (explicit) return explicit
  if (process.env.CORDCLEAN_SPIKE_POWERSHELL) return process.env.CORDCLEAN_SPIKE_POWERSHELL
  // 优先 PowerShell 7（pwsh）：Windows PowerShell 5.1 在本机从 Node 启动时偶发 AMSI AccessViolation；
  // 没有 pwsh 的环境回退到系统自带的 powershell.exe。
  try {
    const probe = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], {
      windowsHide: true,
      timeout: 5000,
    })
    if (!probe.error && probe.status === 0) return 'pwsh'
  } catch {
    /* fall through */
  }
  return 'powershell.exe'
}

function printReport(result) {
  const mark = (value) => (value ? 'PASS' : 'FAIL')
  console.log('CordClean Windows OS 级隔离可行性 spike')
  console.log(`  启动方式：${result.spawnedBy}`)
  console.log(`  PowerShell：${result.powershell} (${result.powershellVersion ?? '?'})；能力 SID：${result.capabilitySid}`)
  console.log(`  写边界：allowed=${mark(result.checks.writeAllowed)}；outside 写=${mark(result.checks.writeOutsideDenied)}；outside 删除=${mark(result.checks.deleteOutsideDenied)}；lowonly(无能力 ACE)=${mark(result.checks.writeLowOnlyDenied)}`)
  console.log(`  读边界：outside 读=${mark(result.checks.readOutsideAllowed)}（预期允许；读侧未隔离）`)
  console.log(`  Job Object：kill-on-close=${mark(result.checks.jobKillOnClose)}`)
  console.log(`  残余：网络=${result.networkAllowed ? '可连接（未限制）' : '未连接'}（回环连接数 ${result.networkConnections}）；Node 子进程=${result.subprocessNodeAllowed ? '可创建（未限制）' : '创建失败'}；cmd.exe 子进程=${result.subprocessCommandAllowed ? '可创建' : '失败（受限令牌/Low IL 下控制台工具可能失败）'}；清理=${result.cleanupOk ? 'OK' : 'FAIL'}`)
  if (result.stderr) console.log(`  stderr：${result.stderr.split(/\r?\n/)[0]}`)
  console.log(result.ok ? '✅ spike 通过（写边界 + Job kill-on-close）' : '❌ spike 未通过（见 checks）')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const asJson = process.argv.includes('--json')
  const result = await runOsIsolationSpike({ includeRaw: asJson })
  if (asJson) {
    process.stdout.write(`${JSON.stringify(result)}\n`)
  } else {
    printReport(result)
  }
  process.exit(result.ok ? 0 : 1)
}
