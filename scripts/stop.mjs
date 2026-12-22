import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const pidFile = path.join(root, '.run/cordclean.pid')
const modeFile = path.join(root, '.run/cordclean.mode')
const readyFile = path.join(root, '.run/desktop-ready')

/** 读取进程命令行（只读），用于确认 PID 确实属于当前目录的 CordClean。 */
function commandLineOf(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return ''
  if (process.platform === 'win32') {
    const query = `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; $p = Get-CimInstance Win32_Process -Filter "ProcessId = ${pid}"; if ($p) { [Console]::Out.Write($p.CommandLine) }`
    const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', query], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 8000,
    })
    return (result.stdout ?? '').trim()
  }
  try {
    return readFileSync(`/proc/${pid}/cmdline`, 'utf8').replace(/\0/g, ' ').trim()
  } catch {
    return ''
  }
}

function isOwnLauncher(pid) {
  const command = commandLineOf(pid).replace(/\//g, '\\').toLowerCase()
  const base = root.replace(/\//g, '\\').toLowerCase()
  return command.includes(base) && command.includes('\\scripts\\launch.mjs')
}

function alive(pid) {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function killTree(pid) {
  if (process.platform === 'win32') {
    execFileSync('taskkill.exe', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
  } else {
    process.kill(pid, 'SIGTERM')
  }
}

let pid = 0
try {
  const value = readFileSync(pidFile, 'utf8').trim()
  if (/^\d+$/.test(value)) pid = Number(value)
} catch {}
let mode = ''
try {
  const value = readFileSync(modeFile, 'utf8').trim()
  if (value === 'desktop' || value === 'web') mode = value
} catch {}

const killed = []
let rejectedForeignPid = false
if (pid && alive(pid)) {
  if (isOwnLauncher(pid)) {
    try {
      killTree(pid)
      killed.push(`pid ${pid}（含子进程）`)
    } catch {}
  } else {
    rejectedForeignPid = true
  }
}
if (existsSync(pidFile)) rmSync(pidFile, { force: true })
if (existsSync(modeFile)) rmSync(modeFile, { force: true })
if (existsSync(readyFile)) rmSync(readyFile, { force: true })

// 注意：不再按端口兜底强杀。7801 上的任意监听进程不一定是 CordClean；
// 没有有效 PID 文件时宁可不杀，避免误伤其它应用。界面右上角电源按钮仍可正常退出。
console.log('')
if (killed.length) {
  console.log('CordClean 已关闭：')
  for (const item of killed) console.log('  - ' + item)
  console.log(mode === 'desktop' ? '桌面窗口应已关闭。' : '浏览器页面可以直接关闭标签页。')
} else if (rejectedForeignPid) {
  console.log('PID 文件已失效：对应进程不是当前目录的 CordClean，未终止任何进程。')
  console.log('如果 CordClean 仍在运行，请点击界面右上角电源按钮退出。')
  process.exitCode = 1
} else {
  console.log('没有发现正在运行的 CordClean（可能已经退出）。')
  console.log('浏览器页面可以直接关闭标签页。')
}
