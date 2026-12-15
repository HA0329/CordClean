// 在受限令牌 + Low 完整性 + Job Object 下运行的探针（仅用于 OS 隔离可行性 spike）。
// 结果写入 allowed 目录的 probe-result.json，由父进程读取；不依赖 stdout/stdin。
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'

const [mode, allowed, outside, lowOnly, portArg] = process.argv.slice(2)

function errorCode(error) {
  if (!error) return 'unknown'
  return String(error.code || error.message || error).slice(0, 160)
}

async function attempt(result, name, fn) {
  try {
    const value = await fn()
    result[name] = true
    return { ok: true, value }
  } catch (error) {
    result[name] = false
    result[`${name}Error`] = errorCode(error)
    return { ok: false, error }
  }
}

async function expectDenied(result, name, fn) {
  try {
    await fn()
    result[name] = false
    result[`${name}Error`] = 'unexpected success'
  } catch (error) {
    result[name] = true
    result[`${name}Error`] = errorCode(error)
  }
}

if (mode === 'kill') {
  // Job Object kill-on-close 探针：等待 1.5s 后写 marker；父进程会在 400ms 关闭 Job 句柄。
  await new Promise((resolve) => setTimeout(resolve, 1500))
  writeFileSync(path.join(allowed, 'kill-marker.txt'), 'still-alive', 'utf8')
  process.exit(0)
}

if (mode !== 'boundary') {
  process.exit(2)
}

const result = {
  mode,
  node: process.version,
  pid: process.pid,
  cwd: process.cwd(),
  temp: process.env.TEMP ?? null,
  tempWritable: false,
}

const allowedFile = path.join(allowed, 'allowed.txt')
const outsideSentinel = path.join(outside, 'sentinel.txt')
const outsideBlocked = path.join(outside, 'blocked.txt')
const lowOnlyFile = path.join(lowOnly, 'lowonly.txt')

// 1) 允许目录：写入、读回、删除
await attempt(result, 'writeAllowed', () => writeFileSync(allowedFile, 'allowed-write', 'utf8'))
await attempt(result, 'readAllowed', () => {
  if (readFileSync(allowedFile, 'utf8') !== 'allowed-write') throw new Error('content mismatch')
})
await attempt(result, 'deleteAllowed', () => rmSync(allowedFile, { force: true }))

// 2) 外部目录（Medium 完整性、无能力 SID ACE）：写入/删除应被拒绝；读取应成功（读不受限）
await expectDenied(result, 'writeOutsideDenied', () => {
  writeFileSync(outsideBlocked, 'should-not-exist', 'utf8')
})
await expectDenied(result, 'deleteOutsideDenied', () => {
  rmSync(outsideSentinel, { force: false })
})
await attempt(result, 'readOutside', () => {
  const content = readFileSync(outsideSentinel, 'utf8')
  if (!content.includes('sentinel')) throw new Error('sentinel content mismatch')
})

// 3) Low 目录但没有能力 SID ACE：Low 完整性允许写，但受限令牌 restricting SID 检查应拒绝。
//    该用例用于证明 ACL 能力 SID 是写边界的一部分，而不是仅靠 Low 完整性。
await expectDenied(result, 'writeLowOnlyDenied', () => {
  writeFileSync(lowOnlyFile, 'should-not-exist', 'utf8')
})

// 4) 网络：DSH 的 WRITE_RESTRICTED/Low IL 方案不限制网络；本 spike 用本机回环服务器验证。
await attempt(result, 'networkAllowed', () =>
  new Promise((resolve, reject) => {
    const socket = net.connect({ host: '127.0.0.1', port: Number(portArg) })
    const timer = setTimeout(() => {
      socket.destroy()
      reject(new Error('loopback connect timeout'))
    }, 4000)
    socket.once('connect', () => {
      socket.write('ping')
    })
    socket.once('data', (chunk) => {
      clearTimeout(timer)
      socket.end()
      if (!String(chunk).includes('pong')) reject(new Error('unexpected response'))
      else resolve()
    })
    socket.once('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
  }),
)

// 5) 子进程：受限令牌没有禁止创建子进程；记录实际结果（残余边界）。
await attempt(result, 'subprocessNodeAllowed', () => {
  const childFile = path.join(allowed, 'child-node.txt')
  const child = spawnSync(
    process.execPath,
    ['-e', "require('node:fs').writeFileSync(" + JSON.stringify(childFile) + ", 'child-ok')"],
    { timeout: 5000, windowsHide: true, stdio: 'ignore' },
  )
  if (child.error) throw child.error
  if (child.status !== 0) throw new Error(`node child exit ${child.status}`)
  if (!readFileSync(childFile, 'utf8').includes('child-ok')) throw new Error('node child output mismatch')
  rmSync(childFile, { force: true })
})

await attempt(result, 'subprocessCommandAllowed', () => {
  const comspec = process.env.ComSpec || 'C:\\Windows\\System32\\cmd.exe'
  const childFile = path.join(allowed, 'child-cmd.txt')
  const child = spawnSync(comspec, ['/c', 'echo child-ok> "' + childFile + '"'], {
    timeout: 5000,
    windowsHide: true,
    stdio: 'ignore',
  })
  if (child.error) throw child.error
  if (child.status !== 0) throw new Error(`cmd child exit ${child.status}`)
  if (!readFileSync(childFile, 'utf8').includes('child-ok')) throw new Error('child output mismatch')
  rmSync(childFile, { force: true })
})

result.sentinelStillExists = existsSync(outsideSentinel)
result.probeResultPath = path.join(allowed, 'probe-result.json')
try {
  writeFileSync(result.probeResultPath, JSON.stringify(result, null, 2), 'utf8')
} catch (error) {
  // 如果写结果都失败，仍让父进程通过退出码/标记文件观察；不要把结果写到外部目录。
  process.stderr.write(`probe: failed to write result: ${errorCode(error)}\n`)
  process.exit(3)
}
process.exit(0)
