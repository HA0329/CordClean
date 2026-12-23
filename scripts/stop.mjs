import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { isOwnLauncher, processAlive } from './process-identity.mjs'

const root = path.resolve(import.meta.dirname, '..')
const pidFile = path.join(root, '.run/cordclean.pid')
const modeFile = path.join(root, '.run/cordclean.mode')
const readyFile = path.join(root, '.run/desktop-ready')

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
if (pid && processAlive(pid)) {
  if (isOwnLauncher(pid, root)) {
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
