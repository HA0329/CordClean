/**
 * 当前项目进程身份校验。status/launch/stop 必须共用同一规则：
 * - PID 存活还不够，命令行必须确实指向当前仓库的 scripts/launch.mjs；
 * - 路径按完整 expected 路径比较，避免 CordClean 误匹配 CordClean-2；
 * - /api/ping 还须返回 CordClean 的 JSON 身份，不能只看任意 200。
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import http from 'node:http'
import path from 'node:path'

export function commandLineOf(pid) {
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

function normalize(value) {
  const slashed = String(value ?? '').replace(/\//g, '\\')
  return process.platform === 'win32' ? slashed.toLowerCase() : slashed
}

/** PID 是否存活且确实在运行当前目录的 scripts/launch.mjs。 */
export function isOwnLauncher(pid, root) {
  const command = normalize(commandLineOf(pid))
  if (!command) return false
  const expected = normalize(path.join(root, 'scripts', 'launch.mjs'))
  // 以完整入口路径（含反斜杠边界）比较：...\proj-2\scripts\launch.mjs 不会命中 ...\proj\scripts\launch.mjs。
  return command.includes(expected)
}

export function processAlive(pid) {
  if (!pid) return false
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** 仅认 CordClean 内核的 JSON 身份；任意别的服务返回 200 不算运行中。 */
export function pingCordClean(baseUrl, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const req = http.get(new URL('api/ping', baseUrl), { timeout: timeoutMs }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve(false)
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          resolve(body?.ok === true && body?.name === 'CordClean')
        } catch {
          resolve(false)
        }
      })
    })
    req.on('error', () => resolve(false))
    req.on('timeout', () => { req.destroy(); resolve(false) })
  })
}
