/**
 * v0.15.0：worker 内 JS 层运行时能力守卫（实际拦截 fs / network / subprocess）。
 *
 * 该源码会被内联进 external-proxy.ts 的 Worker RUNTIME 中执行；不能使用模板字符串或 `${`。
 *
 * 能力来源：插件对象声明的 capabilities.fsRoots / network / childProcess。
 * 默认（模块加载与 setup 之前）为全拒绝；插件模块导入完成后立即按其声明更新策略，
 * setup / scan / clean 期间调用一律按策略检查。
 *
 * 这是运行在 worker 线程内的 JS 调用层守卫：
 * - 能拦住常见 Node API 调用与导入后的解构函数（fs、fs/promises、http/https/http2/net/tls/dgram/dns、
 *   child_process、global fetch/WebSocket、process.binding/dlopen、worker_threads）；
 * - 不是操作系统级沙箱，无法覆盖原生扩展、Node 内部实现漏洞、纯计算资源滥用或绕过 JS 层的攻击；
 * - 不是完整 Worker-first：当前只覆盖 legacy worker 插件（ExternalPluginProxy）；native Cordis 包插件仍走
 *   宿主进程内加载 + 全包静态契约（v0.14.0），并未在本次迁移到 Worker。
 */
export const WORKER_CAPABILITY_GUARD_SOURCE = String.raw`
const runtimePolicy = { fsRoots: [], network: false, subprocess: false }
const CAPABILITY_PREFIX = 'CAPABILITY_DENIED:'
const guardFs = require('node:fs')
const guardFsp = require('node:fs/promises')
const guardPath = require('node:path')
const guardUrl = require('node:url')

function capabilityError(kind, detail) {
  const error = new Error(CAPABILITY_PREFIX + kind + (detail ? ': ' + detail : ''))
  error.code = 'CAPABILITY_DENIED'
  return error
}

function compareKey(value) {
  const normalized = String(value).replace(/\\/g, '/').replace(/\/+$/, '')
  return normalized.toLowerCase()
}

function guardEnv() { return workerData.env || {} }

function expandCapabilityRoot(root) {
  let text = String(root || '')
  text = text.replace(/%([^%]+)%/g, function (_match, name) {
    const found = guardEnv()[String(name).toUpperCase()]
    return typeof found === 'string' ? found : ''
  })
  if (text === '~' || text.startsWith('~/') || text.startsWith('~\\')) {
    text = String(guardEnv().USERPROFILE || '') + text.slice(1)
  }
  return text
}

function canonicalExisting(target) {
  try { return guardFs.realpathSync.native(target) } catch { return null }
}

function canonicalizeForPolicy(target) {
  let current = target
  const tail = []
  for (let i = 0; i < 64; i++) {
    const real = canonicalExisting(current)
    if (real) return tail.length ? guardPath.join.apply(guardPath, [real].concat(tail.reverse())) : real
    const parent = guardPath.dirname(current)
    if (parent === current) return target
    tail.push(guardPath.basename(current))
    current = parent
  }
  return target
}

function applyRuntimeCapabilityPolicy(capabilities) {
  const caps = capabilities && typeof capabilities === 'object' ? capabilities : {}
  const roots = Array.isArray(caps.fsRoots) ? caps.fsRoots : []
  runtimePolicy.fsRoots = []
  for (const rawRoot of roots) {
    if (typeof rawRoot !== 'string' || !rawRoot.trim()) continue
    let expanded = expandCapabilityRoot(rawRoot)
    if (!expanded) continue
    try {
      const absolute = guardPath.resolve(expanded)
      // 不允许把整个盘符根 / 系统目录作为运行时允许根。
      if (/^[a-zA-Z]:[\\/]?$/.test(absolute)) continue
      runtimePolicy.fsRoots.push(compareKey(canonicalizeForPolicy(absolute)))
    } catch {}
  }
  runtimePolicy.network = caps.network === true
  runtimePolicy.subprocess = caps.childProcess === true
}

function requireNetwork(kind) {
  if (!runtimePolicy.network) throw capabilityError('network', kind || '未声明 network 能力')
}

function requireSubprocess(kind) {
  if (!runtimePolicy.subprocess) throw capabilityError('subprocess', kind || '未声明 childProcess 能力')
}

function isNodeInternalLoaderCall() {
  const stack = String(new Error().stack || '')
  return stack.includes('node:internal/modules') || stack.includes('node:internal/process/esm_loader')
}

function checkFsPath(raw) {
  let value = raw
  if (value instanceof URL) value = guardUrl.fileURLToPath(value)
  else if (Buffer.isBuffer(value)) value = value.toString('utf8')
  if (typeof value !== 'string' || !value) throw capabilityError('fs', '非法路径参数')
  const absolute = guardPath.resolve(value)
  // Node 自己的 ESM 解析器会用 fs.realpathSync 定位插件模块；只放行 Node 内部模块调用栈。
  if (isNodeInternalLoaderCall()) return absolute
  if (!runtimePolicy.fsRoots.length) throw capabilityError('fs', '未声明 fsRoots 能力')
  const key = compareKey(canonicalizeForPolicy(absolute))
  for (const root of runtimePolicy.fsRoots) {
    if (key === root || key.startsWith(root + '/')) return absolute
  }
  throw capabilityError('fs', '路径不在允许目录内：' + absolute)
}

const allowedFds = new Set()
function checkFd(fd) {
  if (typeof fd === 'number' && !allowedFds.has(fd)) throw capabilityError('fs', '文件描述符不是由允许目录内的 open 获得')
}

function checkFirstFsArg(arg) {
  if (typeof arg === 'number') { checkFd(arg); return }
  // fs.promises 的 FileHandle：只能由已被检查过的 open 返回；不能伪造出有效 handle。
  if (arg && typeof arg === 'object' && typeof arg.fd === 'number' && typeof arg.readFile === 'function') return
  checkFsPath(arg)
}

function wrapFs(mod, name, indexes, useFd) {
  const original = mod[name]
  if (typeof original !== 'function') return
  mod[name] = function () {
    const args = Array.prototype.slice.call(arguments)
    if (useFd) checkFirstFsArg(args[0])
    for (const index of indexes) checkFsPath(args[index])
    return original.apply(this, args)
  }
}

function installFsGuards() {
  const onePath = [
    'readFileSync', 'readFile', 'writeFileSync', 'writeFile', 'appendFileSync', 'appendFile',
    'readdirSync', 'readdir', 'statSync', 'stat', 'lstatSync', 'lstat', 'existsSync', 'exists',
    'accessSync', 'access', 'realpathSync', 'realpath', 'readlinkSync', 'readlink',
    'mkdirSync', 'mkdir', 'rmSync', 'rm', 'unlinkSync', 'unlink', 'rmdirSync', 'rmdir',
    'truncateSync', 'truncate', 'chmodSync', 'chmod', 'chownSync', 'chown', 'lchownSync', 'lchown',
    'utimesSync', 'utimes', 'lutimesSync', 'lutimes', 'opendirSync', 'opendir',
    'createReadStream', 'createWriteStream', 'watch', 'watchFile', 'unwatchFile', 'statfsSync', 'statfs',
  ]
  for (const name of onePath) wrapFs(guardFs, name, [0], true)
  const twoPath = ['copyFileSync', 'copyFile', 'cpSync', 'cp', 'renameSync', 'rename', 'linkSync', 'link', 'symlinkSync', 'symlink']
  for (const name of twoPath) wrapFs(guardFs, name, [0, 1], false)

  const originalOpenSync = guardFs.openSync
  if (typeof originalOpenSync === 'function') {
    guardFs.openSync = function (path) {
      checkFsPath(path)
      const args = Array.prototype.slice.call(arguments)
      const fd = originalOpenSync.apply(this, args)
      if (typeof fd === 'number') allowedFds.add(fd)
      return fd
    }
  }
  const originalOpen = guardFs.open
  if (typeof originalOpen === 'function') {
    guardFs.open = function (path) {
      checkFsPath(path)
      const args = Array.prototype.slice.call(arguments)
      const callback = args[args.length - 1]
      if (typeof callback === 'function') {
        args[args.length - 1] = function (error, fd) {
          if (!error && typeof fd === 'number') allowedFds.add(fd)
          return callback.apply(this, arguments)
        }
      }
      return originalOpen.apply(this, args)
    }
  }
  const fdMethods = ['readSync', 'read', 'writeSync', 'write', 'fstatSync', 'fstat', 'ftruncateSync', 'ftruncate', 'fsyncSync', 'fsync', 'fdatasyncSync', 'fdatasync', 'fchmodSync', 'fchmod', 'fchownSync', 'fchown', 'futimesSync', 'futimes', 'readvSync', 'readv', 'writevSync', 'writev']
  for (const name of fdMethods) {
    const original = guardFs[name]
    if (typeof original !== 'function') continue
    guardFs[name] = function (fd) {
      if (typeof fd === 'number') { checkFd(fd); return original.apply(this, arguments) }
      return original.apply(this, arguments)
    }
  }
  for (const name of ['closeSync', 'close']) {
    const original = guardFs[name]
    if (typeof original !== 'function') continue
    guardFs[name] = function (fd) {
      if (typeof fd === 'number') checkFd(fd)
      const args = Array.prototype.slice.call(arguments)
      const result = original.apply(this, args)
      if (typeof fd === 'number' && name === 'closeSync') allowedFds.delete(fd)
      if (typeof fd === 'number' && name === 'close') {
        const callback = args[args.length - 1]
        if (typeof callback === 'function') args[args.length - 1] = function (error) { if (!error) allowedFds.delete(fd); return callback.apply(this, arguments) }
      }
      return result
    }
  }

  const promisePathMethods = [
    'readFile', 'writeFile', 'appendFile', 'readdir', 'stat', 'lstat', 'access', 'realpath', 'readlink',
    'mkdir', 'rm', 'unlink', 'rmdir', 'truncate', 'chmod', 'chown', 'lchown', 'utimes', 'lutimes', 'opendir',
    'statfs', 'copyFile', 'cp', 'rename', 'link', 'symlink',
  ]
  for (const name of promisePathMethods) {
    const original = guardFsp[name]
    if (typeof original !== 'function') continue
    guardFsp[name] = function () {
      const args = Array.prototype.slice.call(arguments)
      checkFsPath(args[0])
      if (name === 'copyFile' || name === 'cp' || name === 'rename' || name === 'link' || name === 'symlink') checkFsPath(args[1])
      return original.apply(this, args)
    }
  }
  const originalPromiseOpen = guardFsp.open
  if (typeof originalPromiseOpen === 'function') {
    guardFsp.open = function (path) {
      checkFsPath(path)
      return originalPromiseOpen.apply(this, arguments)
    }
  }
  // fs.promises 与 node:fs/promises 是同一个对象；上面的 patch 对两者同时生效。
  guardFs.promises = guardFsp
}

function wrapNetworkModule(id, names) {
  let mod
  try { mod = require(id) } catch { return }
  for (const name of names) {
    const original = mod[name]
    if (typeof original !== 'function') continue
    mod[name] = function () {
      requireNetwork(id + '#' + name)
      return original.apply(this, arguments)
    }
  }
  if (mod.promises && typeof mod.promises === 'object') {
    for (const name of names) {
      const original = mod.promises[name]
      if (typeof original !== 'function') continue
      mod.promises[name] = function () {
        requireNetwork(id + '#promises.' + name)
        return original.apply(this, arguments)
      }
    }
  }
}

function installNetworkGuards() {
  wrapNetworkModule('node:http', ['request', 'get', 'createServer'])
  wrapNetworkModule('node:https', ['request', 'get', 'createServer'])
  wrapNetworkModule('node:http2', ['connect', 'createServer', 'createSecureServer'])
  wrapNetworkModule('node:net', ['connect', 'createConnection', 'createServer'])
  wrapNetworkModule('node:tls', ['connect', 'createServer'])
  wrapNetworkModule('node:dgram', ['createSocket'])
  wrapNetworkModule('node:dns', ['lookup', 'resolve', 'resolve4', 'resolve6', 'resolveAny', 'resolveCaa', 'resolveCname', 'resolveMx', 'resolveNaptr', 'resolveNs', 'resolvePtr', 'resolveSoa', 'resolveSrv', 'resolveTxt', 'reverse'])
  const originalFetch = globalThis.fetch
  if (typeof originalFetch === 'function') {
    globalThis.fetch = function () {
      if (!runtimePolicy.network) return Promise.reject(capabilityError('network', 'fetch'))
      return originalFetch.apply(this, arguments)
    }
  }
  for (const key of ['WebSocket', 'XMLHttpRequest', 'EventSource']) {
    const Original = globalThis[key]
    if (typeof Original !== 'function') continue
    const Wrapped = function () {
      requireNetwork(key)
      return Reflect.construct(Original, arguments)
    }
    Wrapped.prototype = Original.prototype
    globalThis[key] = Wrapped
  }
}

function installSubprocessGuards() {
  let child
  try { child = require('node:child_process') } catch { child = undefined }
  if (child) {
    for (const name of ['exec', 'execSync', 'execFile', 'execFileSync', 'fork', 'spawn', 'spawnSync']) {
      const original = child[name]
      if (typeof original !== 'function') continue
      child[name] = function () {
        requireSubprocess('child_process#' + name)
        return original.apply(this, arguments)
      }
    }
  }
  try {
    const wt = require('node:worker_threads')
    if (typeof wt.Worker === 'function') {
      wt.Worker = function () { throw capabilityError('worker_threads', '插件不能创建 worker 线程绕过能力守卫') }
    }
  } catch {}
  try {
    process.binding = function (name) { throw capabilityError('process', 'process.binding 不可用（' + String(name) + '）') }
  } catch {}
  try {
    process.dlopen = function () { throw capabilityError('process', 'process.dlopen 不可用') }
  } catch {}
}

function installProcessEnvGuard() {
  const allowed = new Set(['SYSTEMROOT','WINDIR','TEMP','TMP','USERPROFILE','APPDATA','LOCALAPPDATA','PROGRAMDATA','PROGRAMFILES','PROGRAMFILES(X86)','HOMEDRIVE','HOMEPATH','PATH','COMSPEC','PATHEXT'])
  for (const key of Object.keys(process.env)) {
    if (!allowed.has(key.toUpperCase())) { try { delete process.env[key] } catch {} }
  }
}

let runtimeGuardsInstalled = false
function installRuntimeGuards() {
  if (runtimeGuardsInstalled) return
  runtimeGuardsInstalled = true
  installFsGuards()
  installNetworkGuards()
  installSubprocessGuards()
  installProcessEnvGuard()
}
installRuntimeGuards()
`
