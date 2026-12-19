import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ExternalPluginProxy, sanitizePluginEnv } from '../packages/core/src/domains/kernel/external-proxy.ts'
import { createSandbox } from './helpers.ts'

const sandbox = createSandbox()
const write = (name: string, code: string) => {
  const file = path.join(sandbox.root, name)
  writeFileSync(file, code, 'utf8')
  return file
}

const GOOD = `
export default {
  name: 'fixture-plugin',
  version: '1.0.0',
  capabilities: { fsRoots: ['C:\\\\Temp'] },
  async setup(ctx) {
    ctx.cleaner.define({
      id: 'fixture-task', name: 'Fixture', category: 'system', risk: 'safe',
      targets: [], scan(scan) { scan.emit({ path: 'C:\\\\Temp\\\\a.tmp', kind: 'file', size: 3 }) },
    })
  },
}
`

describe('外部插件跨线程代理', () => {
  it('describe 返回任务元数据，scan 在 worker 中执行', async () => {
    const { proxy, info } = await ExternalPluginProxy.create(write('good.mjs', GOOD))
    try {
      expect(info.name).toBe('fixture-plugin')
      expect(info.tasks).toHaveLength(1)
      expect(info.tasks[0]).toMatchObject({ id: 'fixture-task', risk: 'safe' })
      const items = await proxy.scan('fixture-task')
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ path: 'C:\\Temp\\a.tmp', size: 3 })
    } finally {
      await proxy.dispose()
    }
  })

  it('scanWithCoverage 将 worker 内的错误、根目录与排除证据返回宿主', async () => {
    const file = write('coverage.mjs', `
export default {
  name: 'coverage-plugin',
  capabilities: { fsRoots: ['C:\\\\Temp'] },
  setup(ctx) {
    ctx.cleaner.define({
      id: 'coverage-task', name: 'Coverage', category: 'system', risk: 'safe', targets: ['C:\\\\Temp'],
      scan(scan) {
        scan.reportRoot('C:\\\\Temp', 'scanned')
        scan.markExcluded('C:\\\\Temp\\\\.git', '默认排除')
        scan.markIncomplete('深度限制', 'C:\\\\Temp\\\\nested')
        scan.addError({ path: 'C:\\\\Temp\\\\locked', message: '访问被拒绝', code: 'EPERM' })
        scan.emit({ path: 'C:\\\\Temp\\\\a.tmp', kind: 'file', size: 3 })
      },
    })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file)
    try {
      const result = await proxy.scanWithCoverage('coverage-task')
      expect(result.items).toHaveLength(1)
      expect(result.rootCount).toBe(1)
      // markIncomplete('深度限制', 'C:\\Temp\\nested') 位于已声明根内，按覆盖契约最终根状态为 incomplete；
      // 之前的 reportRoot('scanned') 不能被后续缺口冲掉。
      expect(result.roots[0]).toMatchObject({ status: 'incomplete' })
      expect(result.excludedCount).toBe(1)
      expect(result.incompleteReasons[0]).toMatchObject({ reason: '深度限制' })
      expect(result.errorCount).toBe(1)
      expect(result.errors[0]).toMatchObject({ code: 'EPERM' })
      // 旧 API 仍只返回数组，避免破坏既有代理调用方。
      expect(await proxy.scan('coverage-task')).toHaveLength(1)
    } finally {
      await proxy.dispose()
    }
  })

  it('外部插件的最终覆盖缺口不能被后续 scanned 状态冲掉', async () => {
    const file = write('coverage-monotonic.mjs', `
export default {
  name: 'coverage-monotonic-plugin',
  capabilities: { fsRoots: ['C:\\\\Temp'] },
  setup(ctx) {
    ctx.cleaner.define({
      id: 'coverage-monotonic-task', name: 'Coverage monotonic', category: 'system', risk: 'safe', targets: ['C:\\\\Temp'],
      scan(scan) {
        scan.reportRoot('C:\\\\Temp', 'incomplete', '权限拒绝')
        scan.reportRoot('C:\\\\Temp', 'scanned')
      },
    })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file)
    try {
      const result = await proxy.scanWithCoverage('coverage-monotonic-task')
      expect(result.roots[0]).toMatchObject({ status: 'incomplete', reason: '权限拒绝' })
    } finally {
      await proxy.dispose()
    }
  })

  it('setup 抛错时 create 直接失败，不影响主进程', async () => {
    const bad = write('bad.mjs', "export default { name: 'bad', async setup(){ throw new Error('bad setup') } }")
    await expect(ExternalPluginProxy.create(bad, { timeoutMs: 2000 })).rejects.toThrow(/bad setup/)
  })
it('configure 在同一个 worker 内重新校验配置并生效', async () => {
    const file = write('configurable.mjs', `
export default {
  name: 'cfg-plugin',
  capabilities: { fsRoots: ['C:\\\\Temp'] },
  Config(raw) { const size = Number(raw.size ?? 1); if (size < 0) throw new Error('size 不能为负'); return { size } },
  async setup(ctx, config) {
    ctx.cleaner.define({
      id: 'cfg-task', name: 'Cfg', category: 'system', risk: 'safe', targets: [],
      scan(scan) { scan.emit({ path: 'C:\\\\Temp\\\\x.tmp', kind: 'file', size: config.size }) },
    })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file)
    try {
      const before = await proxy.scan('cfg-task')
      expect(before[0]).toMatchObject({ size: 1 })
      const info = await proxy.configure({ size: 7 })
      expect(info.tasks).toHaveLength(1)
      const after = await proxy.scan('cfg-task')
      expect(after[0]).toMatchObject({ size: 7 })
      await expect(proxy.configure({ size: -1 })).rejects.toThrow(/size/)
    } finally {
      await proxy.dispose()
    }
  })
it('声明 customClean 的插件可执行自定义清理，未声明则拒绝', async () => {
    const file = write('cleaner.mjs', `
export default {
  name: 'clean-plugin',
  capabilities: { fsRoots: [], customClean: true },
  setup(ctx) {
    ctx.cleaner.define({
      id: 'clean-task', name: 'Clean', category: 'system', risk: 'safe', targets: [],
      scan() {},
      async clean(items) { return items.map((item) => ({ itemId: item.itemId, path: item.path, ok: true, bytes: 1 })) },
    })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file)
    try {
      const result = await proxy.clean('clean-task', [{ itemId: 'a', path: 'C:\\Temp\\a' }], { mode: 'delete' }) as any[]
      expect(result[0]).toMatchObject({ itemId: 'a', ok: true })
    } finally {
      await proxy.dispose()
    }

    const noCap = write('nocap.mjs', `
export default {
  name: 'nocap',
  capabilities: { fsRoots: [] },
  setup(ctx) { ctx.cleaner.define({ id: 't', name: 'T', category: 'system', risk: 'safe', targets: [], scan() {}, async clean() { return [] } }) },
}
`)
    const second = await ExternalPluginProxy.create(noCap)
    try {
      await expect(second.proxy.clean('t', [])).rejects.toThrow(/customClean/)
    } finally {
      await second.proxy.dispose()
    }
  })
})

describe('外部插件 worker 环境变量白名单', () => {
  it('sanitizePluginEnv 只保留白名单变量并过滤凭据', () => {
    const env = sanitizePluginEnv({
      SystemRoot: 'C:\\Windows',
      windir: 'C:\\Windows',
      TEMP: 'C:\\Temp',
      TMP: 'C:\\Tmp',
      USERPROFILE: 'C:\\Users\\mock',
      APPDATA: 'C:\\Users\\mock\\AppData\\Roaming',
      LOCALAPPDATA: 'C:\\Users\\mock\\AppData\\Local',
      PROGRAMDATA: 'C:\\ProgramData',
      PROGRAMFILES: 'C:\\Program Files',
      'ProgramFiles(x86)': 'C:\\Program Files (x86)',
      HOMEDRIVE: 'C:',
      homedrive: 'C:',
      HOMEPATH: '\\Users\\mock',
      PATH: 'C:\\Windows\\System32',
      COMSPEC: 'C:\\Windows\\System32\\cmd.exe',
      PATHEXT: '.EXE;.CMD',
      // 以下全部不应出现在白名单结果中
      DEEPSEEK_API_KEY: 'sk-deepseek',
      OPENAI_API_KEY: 'sk-openai',
      DASHSCOPE_API_KEY: 'sk-dashscope',
      MOCK_API_KEY: 'sk-mock',
      GITHUB_TOKEN: 'ghp_xxx',
      CLIENT_SECRET: 'secret',
      DB_PASSWORD: 'password',
      DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
      RANDOM_VAR: 'nope',
    })
    expect(env).toEqual({
      SYSTEMROOT: 'C:\\Windows',
      WINDIR: 'C:\\Windows',
      TEMP: 'C:\\Temp',
      TMP: 'C:\\Tmp',
      USERPROFILE: 'C:\\Users\\mock',
      APPDATA: 'C:\\Users\\mock\\AppData\\Roaming',
      LOCALAPPDATA: 'C:\\Users\\mock\\AppData\\Local',
      PROGRAMDATA: 'C:\\ProgramData',
      PROGRAMFILES: 'C:\\Program Files',
      'PROGRAMFILES(X86)': 'C:\\Program Files (x86)',
      HOMEDRIVE: 'C:',
      HOMEPATH: '\\Users\\mock',
      PATH: 'C:\\Windows\\System32',
      COMSPEC: 'C:\\Windows\\System32\\cmd.exe',
      PATHEXT: '.EXE;.CMD',
    })
  })

  it('worker 内 ctx.env 只能读到白名单变量，读不到 API Key', async () => {
    const file = write('env-probe.mjs', `
export default {
  name: 'env-probe',
  capabilities: { fsRoots: [] },
  setup(ctx) {
    ctx.cleaner.define({
      id: 'env-task', name: 'Env', category: 'system', risk: 'safe', targets: [],
      scan(scan) {
        const profile = ctx.system.env.get('userprofile') ?? ''
        const secret = ctx.system.env.get('deepseek_api_key') ?? ctx.system.env.get('OPENAI_API_KEY') ?? ''
        scan.emit({ path: 'C:\\\\Temp\\\\probe.tmp', kind: 'file', size: profile ? 1 : 0, title: secret || 'no-secret' })
      },
    })
  },
}
`)
    const { proxy } = await ExternalPluginProxy.create(file, {
      env: {
        USERPROFILE: 'C:\\Users\\mock',
        WINDIR: 'C:\\Windows',
        DEEPSEEK_API_KEY: 'sk-deepseek',
        OPENAI_API_KEY: 'sk-openai',
        DASHSCOPE_API_KEY: 'sk-dashscope',
        GITHUB_TOKEN: 'ghp_xxx',
        DB_PASSWORD: 'password',
      },
    })
    try {
      const items = await proxy.scan('env-task')
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ size: 1, title: 'no-secret' })
    } finally {
      await proxy.dispose()
    }
  })
})