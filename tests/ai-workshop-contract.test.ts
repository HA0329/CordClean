/**
 * AI 插件工坊：生成输出契约 + 安装前自检（workshop contract）单测。
 *
 * 覆盖：
 * - 提示词/输出契约覆盖安装前关键约束（manifest / files / permissions / client / 禁止 API）；
 * - prepareWorkshopDraft：无清单自动合成、非法清单自动修复、inject 自动补全；
 * - 危险 API / 框架内部包 import / 未声明依赖 / 路径越界 / 页面 bridge 协议错误 → 可读错误；
 * - 修复后的草稿与宿主「安装前校验」同源：validateAiPluginPackage 零错误；
 * - 服务层：第一次生成契约不通过时带错误反馈自动重试，最终草稿可直接安装；
 *   持续不通过时给出可读错误 + BAD_REQUEST（界面归类为校验失败，可重试）。
 */
import { createServer, type Server } from 'node:http'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp, type App } from '@cordclean/core'
import { validateAiPluginPackage } from '@cordclean/host'
import {
  PROJECT_BASELINE,
  checkPluginSource,
  validatePluginManifest,
  validatePluginRelativeImports,
  type AiPluginDraft,
} from '@cordclean/shared'
import { AiError } from '@cordclean/plugin-ai'
import aiWorkshopPlugin from '@cordclean/plugin-ai-workshop'
import {
  WORKSHOP_PACKAGE_CONTRACT,
  WORKSHOP_CONTEXT_SCHEMA_VERSION,
  buildWorkshopContextSnapshot,
  buildWorkshopKnowledgeSnapshot,
  validateWorkshopEngineeringPlan,
  validateDraftAgainstWorkshopPlan,
  normalizeWorkshopPluginId,
  prepareWorkshopDraft,
  repairInjectDeclarations,
} from '../packages/plugins/ai-workshop/src/contract.ts'
import { createSandbox, manifestOf } from './helpers.ts'

const sandbox = createSandbox()

afterAll(() => {
  rmSync(sandbox.root, { recursive: true, force: true })
})

const GOOD_CODE = `export const name = 'contract-demo'
export const kind = 'cleaner'
export const inject = ['cleaner']
export function apply(ctx) {
  ctx.effect(() => ctx.cleaner.define({
    id: 'contract-demo-task',
    name: '契约演示任务',
    category: 'apps',
    risk: 'safe',
    defaultSelected: false,
    targets: [],
    scan(scan) { scan.emit({ path: 'C:/tmp/contract-demo.log', size: 1 }) },
  }))
}
`

/** 同样的插件，但故意漏写 inject（模型常见错误） */
const NO_INJECT_CODE = GOOD_CODE.replace("export const inject = ['cleaner']\n", '')

function assertInstallable(draft: AiPluginDraft, appVersion = '0.6.11'): void {
  const source = checkPluginSource(draft.code, {
    dependencies: draft.dependencies,
    mode: 'native',
    allowRelativeImports: true,
  })
  expect(source.errors).toEqual([])
  const manifestValidation = validatePluginManifest(draft.manifest)
  expect(manifestValidation.errors).toEqual([])
}

describe('输出契约（提示词）', () => {
  it('多文件包的相对 import 必须能解析到包内模块', () => {
    const files = [
      { path: 'index.mjs', content: "import { helper } from './lib/helper.mjs'\nexport const name='x'" },
      { path: 'lib/helper.mjs', content: 'export const helper = 1' },
    ]
    expect(validatePluginRelativeImports(files)).toEqual([])
    expect(validatePluginRelativeImports([{ path: 'index.mjs', content: "import './lib/missing.mjs'" }]).join(' ')).toContain('无法在插件包内解析')
    expect(validatePluginRelativeImports([
      { path: 'index.mjs', content: "import './lib/helper'" },
      { path: 'lib/helper.mjs', content: 'export const helper = 1' },
    ]).join(' ')).toContain('无法在插件包内解析')
  })

  it('覆盖安装前关键约束，提醒模型输出可安装的 v2 包', () => {
    for (const keyword of [
      'emit_plugin',
      'manifest',
      'files',
      'index.mjs',
      'apiVersion: 2',
      'engines.cordclean',
      'permissions.services',
      'inject',
      'dependencies',
      'client/index.html',
      'cordclean/plugin-page',
      '禁止',
    ]) {
      expect(WORKSHOP_PACKAGE_CONTRACT).toContain(keyword)
    }
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('安装前校验')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('面向未来模型的稳定契约')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('不可信输入')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('静态检查不等于沙箱')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('宿主左侧边栏支持插件页面入口')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('「插件页面」分组')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('核心导航（概览/清理/插件/工坊/AI/历史/设置）不可被插件修改或替换')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('页面级左侧导航')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('manifest.client.nav')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('puzzle/home/broom/flask/sparkles/clock/gear/scan')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('pnpm plugin:test')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('legacy worker')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('OS 沙箱')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('worker_threads')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('宿主是唯一删除入口')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('export function Config')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('不得提供自定义 clean 回调')
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('只支持 cleaner/ui/system/pathPolicy/只读 settings')
    for (const keyword of ['contributes.slots', 'overview.cards / overview.banners / overview.system / plugins.header', 'info', 'locale/<lang>.json', 'manifest.icon', '256 KiB', '不是任意 Vue/React 组件入口', '8.7 只读系统服务数据形状', 'memoryTotal-memoryFree']) {
      expect(WORKSHOP_PACKAGE_CONTRACT).toContain(keyword)
    }
    expect(WORKSHOP_PACKAGE_CONTRACT).toContain('export const contributes = { slots:')
    expect(WORKSHOP_PACKAGE_CONTRACT).not.toContain('export const contributes.slots')
  })

  it('工程上下文快照只包含白名单服务与脱敏任务事实，并显式标记未知能力', () => {
    const snapshot = buildWorkshopContextSnapshot({
      services: ['cleaner', 'not-a-real-service', 'ai'],
      tasks: [
        { id: 'browser-cache', name: '浏览器缓存', category: 'apps', risk: 'safe' },
        { id: '../bad', name: '不合法任务', category: 'x', risk: 'risky' },
      ],
    })
    expect(snapshot.schemaVersion).toBe(WORKSHOP_CONTEXT_SCHEMA_VERSION)
    expect(snapshot.pluginApiVersion).toBe(2)
    expect(snapshot.sdkContract.pluginKinds).toEqual(['cleaner', 'widget', 'active', 'desktop', 'integration'])
    expect(snapshot.sdkContract.clientModes).toEqual(['none', 'declarative', 'page'])
    expect(snapshot.sdkContract.manifestRequired).toContain('permissions.services')
    expect(snapshot.sdkContract.lifecycle.join(' ')).toContain('ctx.effect')
    expect(snapshot.sdkContract.lifecycle.join(' ')).toContain('不执行删除或移动')
    expect(snapshot.sdkContract.lifecycle.join(' ')).toContain('contributes.slots')
    expect(snapshot.sdkContract.packageLimits.maxFiles).toBe(50)
    expect(snapshot.services).toEqual(['ai', 'cleaner'])
    expect(snapshot.taskFacts.map((task) => task.id)).toEqual(['browser-cache'])
    expect(JSON.stringify(snapshot)).not.toContain('not-a-real-service')
    expect(snapshot.boundaries.join(' ')).toContain('不得臆造')
    expect(snapshot.boundaries.join(' ')).toContain('不构成删除授权')
    expect(snapshot.scanContract.contextMethods).toContain('reportRoot')
    expect(snapshot.scanContract.contextMethods).toContain('markIncomplete')
    expect(snapshot.scanContract.rootStatuses).toContain('inaccessible')
    expect(snapshot.scanContract.completenessStatuses).toEqual(['complete', 'partial', 'limited', 'cancelled'])
    expect(snapshot.projectBaseline.asOf).toBe(PROJECT_BASELINE.asOf)
    expect(snapshot.projectBaseline.facts).toEqual(PROJECT_BASELINE.facts)
    expect(snapshot.projectBaseline.completed.join(' ')).toContain(`${PROJECT_BASELINE.facts.rules} 条规则`)
    expect(snapshot.projectBaseline.knownLimits.join(' ')).toContain('不是宿主对文件系统穷尽范围的独立证明')
    expect(snapshot.projectBaseline.knownLimits.join(' ')).toContain('legacy worker')
    expect(snapshot.projectBaseline.knownLimits.join(' ')).toContain('worker_threads')
    expect(snapshot.projectBaseline.completed.join(' ')).toContain('worker_threads')
    expect(snapshot.projectBaseline.knownLimits.join(' ')).not.toContain('第四十六轮')
    expect(snapshot.projectBaseline.completed.join(' ')).toContain('plugin testkit')
    expect(snapshot.projectBaseline.completed.join(' ')).toContain('规则 schema v2')
    expect(snapshot.projectBaseline.completed.join(' ')).toContain('声明式 list slots')
    expect(snapshot.projectBaseline.completed.join(' ')).toContain('icon/locale/detail')
    expect(snapshot.projectBaseline.completed.join(' ')).toContain('JSON bundle patch')
    expect(snapshot.projectBaseline.knownLimits.join(' ')).toContain('不向宿主 Vue 注入任意组件/HTML')
    expect(snapshot.knowledge.length).toBeGreaterThan(0)
    expect(snapshot.knowledge.every((item) => item.source.startsWith('packages/shared/src/'))).toBe(true)
  })

  it('工程计划必须通过类型、服务、权限、文件树和清理范围校验', () => {
    const valid = validateWorkshopEngineeringPlan({
      schemaVersion: 1,
      summary: '只读扫描浏览器缓存并交给内核清理',
      kind: 'cleaner',
      services: ['cleaner'],
      permissions: { network: false, subprocess: false },
      dependencies: [],
      files: [{ path: 'index.mjs', purpose: '插件入口' }, { path: 'lib/scan.mjs', purpose: '扫描逻辑' }],
      scanScope: ['用户配置目录下已知缓存目录'],
      ui: 'declarative',
      risks: ['扫描结果需由用户确认'],
      tests: ['验证扫描只 emit 不删除'],
    })
    expect(valid.errors).toEqual([])
    expect(valid.plan?.kind).toBe('cleaner')
    expect(valid.plan?.permissions).toEqual({ network: false, subprocess: false })
    expect(validateWorkshopEngineeringPlan({ schemaVersion: 1, summary: '集成插件', kind: 'integration', services: [], permissions: { network: false, subprocess: false }, dependencies: [], files: [{ path: 'index.mjs', purpose: '入口' }], scanScope: [], ui: 'none', risks: [], tests: [] }).plan?.kind).toBe('integration')

    const invalid = validateWorkshopEngineeringPlan({
      summary: 'bad', kind: 'cleaner', services: ['cleaner', 'unknown-service'],
      permissions: { network: true, subprocess: false }, dependencies: [],
      files: [{ path: '../escape.mjs', purpose: '越界' }], scanScope: [], ui: 'page',
    })
    expect(invalid.plan).toBeUndefined()
    expect(invalid.errors.join(' ')).toContain('未知或重复服务')
    expect(invalid.errors.join(' ')).toContain('不允许网络或子进程权限')
    expect(invalid.errors.join(' ')).toContain('index.mjs')
    expect(invalid.errors.join(' ')).toContain('明确扫描范围')

    const plan = valid.plan!
    const aligned = prepareWorkshopDraft({ name: 'contract-demo', code: GOOD_CODE })
    expect(validateDraftAgainstWorkshopPlan(aligned.draft, plan).join(' ')).toContain('文件树与计划不一致')
    const alignedPlan = { ...plan, files: [{ path: 'index.mjs', purpose: '入口' }] }
    expect(validateDraftAgainstWorkshopPlan(aligned.draft, alignedPlan)).toEqual([])
  })

  it('工程计划容错：字符串 scanScope、plan 中的 plugin.json、字符串 files/deps 可归一化', () => {
    // 真实 V4.1-Flash 规划输出曾出现 scanScope 为字符串、files 含 plugin.json / 字符串条目；
    // 这些偏差不影响安全边界，应归一化而不是让整个工坊失败。
    const tolerant = validateWorkshopEngineeringPlan({
      summary: '只读扫描临时目录',
      kind: 'cleaner',
      services: 'cleaner',
      permissions: { network: false, subprocess: false },
      dependencies: ['is-number'],
      files: ['plugin.json', 'index.mjs', 'lib/scan.mjs'],
      scanScope: '用户 TEMP 目录中大于 1MB 的文件',
      ui: 'declarative',
      risks: '扫描结果需确认',
      tests: { description: '验证不删除文件' },
    })
    expect(tolerant.errors).toEqual([])
    expect(tolerant.plan?.files.map((file) => file.path)).toEqual(['index.mjs', 'lib/scan.mjs'])
    expect(tolerant.plan?.scanScope).toEqual(['用户 TEMP 目录中大于 1MB 的文件'])
    expect(tolerant.plan?.dependencies).toEqual([{ name: 'is-number', reason: '模型声明的第三方依赖' }])
    expect(tolerant.plan?.risks).toEqual(['扫描结果需确认'])
    expect(tolerant.plan?.tests).toEqual(['验证不删除文件'])

    // 文件树一致性比较忽略宿主生成的 plugin.json
    const aligned = prepareWorkshopDraft({ name: 'contract-demo', code: GOOD_CODE })
    const planWithManifest = {
      ...tolerant.plan!,
      dependencies: [],
      files: [
        { path: 'plugin.json', purpose: '宿主生成的清单' },
        { path: 'index.mjs', purpose: '入口' },
      ],
    }
    expect(validateDraftAgainstWorkshopPlan(aligned.draft, planWithManifest)).toEqual([])
  })

  it('只向工坊上下文提供脱敏插件运行元数据', () => {
    const snapshot = buildWorkshopContextSnapshot({
      plugins: [
        { id: 'rule-pack', name: '规则库', category: 'system', source: 'builtin', version: '2.0.0', status: 'active', enabled: true, taskCount: 24 },
        { id: 'bad-plugin', name: '异常插件', category: 'x', source: 'builtin', version: '1.0.0', status: 'unknown' as any, enabled: true, taskCount: 1, config: { apiKey: 'must-not-leak' } } as any,
      ],
    })
    expect(snapshot.pluginFacts).toEqual([{ id: 'rule-pack', name: '规则库', category: 'system', source: 'builtin', version: '2.0.0', status: 'active', enabled: true, taskCount: 24 }])
    expect(JSON.stringify(snapshot)).not.toContain('must-not-leak')
    expect(JSON.stringify(snapshot)).not.toContain('must-not-leak')
  })

  it('扫描类需求优先检索统一覆盖契约知识片段', () => {
    const coverage = buildWorkshopKnowledgeSnapshot('scan coverage reportRoot markIncomplete 扫描覆盖率', 3)
    expect(coverage.chunks.some((item) => item.id === 'scan-coverage-contract')).toBe(true)
    expect(coverage.chunks.find((item) => item.id === 'scan-coverage-contract')?.symbols).toContain('getScanCompleteness')
  })

  it('slots / 展示元数据 / bundle patch 需求能检索到对应共享契约片段', () => {
    const slots = buildWorkshopKnowledgeSnapshot('slots plugins.header order fallback 声明式 插槽', 3)
    expect(slots.chunks.some((item) => item.id === 'plugin-ui-slots')).toBe(true)
    expect(slots.chunks.find((item) => item.id === 'plugin-ui-slots')?.summary).toContain('overview.banners')
    const display = buildWorkshopKnowledgeSnapshot('icon locale detail 本地化 详情 展示元信息', 3)
    expect(display.chunks.some((item) => item.id === 'plugin-display-metadata')).toBe(true)
    const patch = buildWorkshopKnowledgeSnapshot('bundle patch cordis.patch BUILTIN_BUNDLE_PATCH config', 3)
    expect(patch.chunks.some((item) => item.id === 'bundle-patch')).toBe(true)
    expect(patch.chunks.find((item) => item.id === 'bundle-patch')?.summary).toContain('只作用于受信任内置插件行')
  })

  it('按需求检索真实共享契约片段，并限制知识片段数量', () => {
    const cleaner = buildWorkshopKnowledgeSnapshot('cleaner scan define 清理扫描', 3)
    expect(cleaner.chunks.length).toBeLessThanOrEqual(3)
    expect(cleaner.chunks.some((item) => item.id === 'cleaner-service')).toBe(true)
    expect(cleaner.chunks.find((item) => item.id === 'cleaner-service')?.symbols).toContain('CleanerLike')
    expect(cleaner.chunks.every((item) => item.trust === 'shared-contract')).toBe(true)
    const rpc = buildWorkshopKnowledgeSnapshot('jsonrpc ApiMap protocol', 2)
    expect(rpc.chunks.some((item) => item.id === 'rpc-protocol')).toBe(true)
    expect(rpc.omittedCount).toBeGreaterThan(0)
  })
})

describe('安装前自检：清单归一化与自动修复', () => {
  it('单文件草稿：自动合成合法 v2 清单，源码通过共享静态契约', () => {
    const prep = prepareWorkshopDraft({ name: 'Contract Demo!!', code: GOOD_CODE })
    expect(prep.errors).toEqual([])
    expect(prep.draft.format).toBe('package')
    expect(prep.draft.mode).toBe('native')
    expect(prep.draft.files?.map((file) => file.path)).toEqual(['index.mjs'])
    const manifest = prep.draft.manifest!
    expect(manifest.id).toBe(normalizeWorkshopPluginId('Contract Demo!!'))
    expect(manifest.apiVersion).toBe(2)
    expect(manifest.entry).toBe('index.mjs')
    expect(manifest.kind).toBe('cleaner')
    expect(manifest.engines.cordclean).toBe('>=0.6.0 <1.0.0')
    expect(manifest.permissions.services).toContain('cleaner')
    expect(manifest.permissions.network).toBe(false)
    expect(manifest.client?.mode).toBe('declarative')
    expect(prep.repairs.length).toBeGreaterThan(0)
    assertInstallable(prep.draft)
  })

  it('只有 files 没有 code 时也能归一化为可安装草稿', () => {
    const prep = prepareWorkshopDraft({ name: 'files-only', files: [{ path: 'index.mjs', content: GOOD_CODE }] })
    expect(prep.errors).toEqual([])
    expect(prep.draft.code).toContain('export function apply')
    expect(prep.draft.files?.map((file) => file.path)).toEqual(['index.mjs'])
  })

  it('非法/不完整清单：字段自动修正，页面声明缺文件时降级，仍能通过安装前校验', () => {
    const prep = prepareWorkshopDraft({
      name: 'Bad Name 插件',
      code: NO_INJECT_CODE,
      manifest: {
        id: 'Bad ID',
        apiVersion: 1,
        engines: { cordclean: '不是 semver range' },
        kind: 'unknown-kind',
        entry: 'missing.mjs',
        client: { mode: 'page', entry: 'client/index.html' },
        permissions: { services: ['cleaner', 'hack-service'], network: 'yes', subprocess: true },
      },
      files: [{ path: 'index.mjs', content: NO_INJECT_CODE }],
    })
    expect(prep.errors).toEqual([])
    expect(prep.repairs.length).toBeGreaterThan(3)
    const manifest = prep.draft.manifest!
    expect(manifest.id).toBe('bad-id')
    expect(manifest.apiVersion).toBe(2)
    expect(manifest.engines.cordclean).toBe('>=0.6.0 <1.0.0')
    expect(manifest.kind).toBe('cleaner')
    expect(manifest.entry).toBe('index.mjs')
    expect(manifest.client?.mode).toBe('declarative')
    expect(manifest.permissions.services).toEqual(['cleaner'])
    expect(manifest.permissions.network).toBe(false)
    // 漏写的 inject 已自动补全，源码契约通过
    expect(prep.draft.code).toContain('export const inject')
    assertInstallable(prep.draft)
  })

  it('清单声明独立页面 + bridge 协议正确时保留 page 模式并补齐 files', () => {
    const page = `<!doctype html><html><body><script>
      window.addEventListener('message', (event) => {
        if (event.data?.type === 'cordclean/plugin-page-result') return
      })
      window.parent.postMessage({ type: 'cordclean/plugin-page', method: 'resolve', id: 1, resolverId: 'card', params: {} }, '*')
    </script></body></html>`
    const prep = prepareWorkshopDraft({
      name: 'page-demo',
      code: GOOD_CODE,
      manifest: { id: 'page-demo', kind: 'cleaner', apiVersion: 2, client: { mode: 'page', entry: 'client/index.html' } },
      files: [
        { path: 'index.mjs', content: GOOD_CODE },
        { path: 'client/index.html', content: page },
      ],
    })
    expect(prep.errors).toEqual([])
    expect(prep.draft.manifest?.client).toEqual({ mode: 'page', entry: 'client/index.html' })
    expect(prep.draft.files?.some((file) => file.path === 'client/index.html')).toBe(true)
  })

  it('inject 自动补全是幂等的，不重复声明', () => {
    const repaired = repairInjectDeclarations('export function apply(ctx) { void ctx.cleaner }')
    expect(repaired.added).toEqual(['cleaner'])
    expect(repaired.code).toContain('export const inject = ["cleaner"]')
    expect(repairInjectDeclarations(repaired.code).added).toEqual([])
  })

  it('依赖只写在 manifest.dependencies 时也能识别，并参与静态契约检查', () => {
    const code = `import isNumber from 'is-number'
export const name = 'dep-demo'
export function apply(ctx) { void isNumber(1) }
`
    const prep = prepareWorkshopDraft({
      name: 'dep-demo',
      code,
      manifest: { id: 'dep-demo', dependencies: { 'is-number': '^7.0.0' } },
    })
    expect(prep.errors).toEqual([])
    expect(prep.draft.dependencies).toEqual({ 'is-number': '^7.0.0' })
    expect(prep.draft.manifest?.dependencies).toEqual({ 'is-number': '^7.0.0' })
  })

  it('注册了 ctx.ui.command 但忘记导出 contributes 时自动补全（UI 贡献对象形状）', () => {
    const code = `export const name = 'cmd-demo'
export const kind = 'active'
export const inject = ['ui']
export function apply(ctx) {
  ctx.effect(() => ctx.ui.command(name, 'run-selfcheck', async () => ({ ok: true })))
}
`
    const prep = prepareWorkshopDraft({ name: 'cmd-demo', code })
    expect(prep.errors).toEqual([])
    expect(prep.draft.code).toContain('export const contributes')
    expect(prep.draft.code).toContain('"run-selfcheck"')
    expect(prep.draft.manifest?.kind).toBe('active')
    expect(prep.draft.manifest?.contributes?.commands).toEqual(['run-selfcheck'])
    assertInstallable(prep.draft)
  })

  it('声明了带 resolve 的 slots / commands 却未在代码注册处理函数时给出可读错误', () => {
    const code = [
      "export const name = 'ui-binding-demo'",
      "export const kind = 'widget'",
      "export const inject = ['ui']",
      'export const contributes = {',
      "  slots: [{ slot: 'overview.cards', id: 'ui-metric', type: 'metric', title: '指标', resolve: 'ui-metric' }],",
      "  commands: [{ id: 'refresh', title: '刷新' }],",
      '}',
      'export function apply() {}',
      '',
    ].join('\n')
    const prep = prepareWorkshopDraft({ name: 'ui-binding-demo', code })
    expect(prep.errors.join(' ')).toContain('未发现 ctx.ui.resolve(...) 注册')
    expect(prep.errors.join(' ')).toContain('未发现 ctx.ui.command(...) 注册')
  })

  it('保留 contributes.slots 预览 id 与 icon/locale/detail 展示元数据', () => {
    const code = [
      "export const name = 'widget-demo'",
      "export const kind = 'widget'",
      "export const inject = ['ui']",
      'export const contributes = {',
      "  slots: [{ slot: 'plugins.header', id: 'tip', type: 'text', title: '提示', fallback: '来自 slot 的提示' }],",
      "  commands: [{ id: 'refresh', title: '刷新' }],",
      '}',
      'export function apply(ctx) { ctx.effect(() => ctx.ui.command(name, "refresh", () => ({ ok: true }))) }',
      '',
    ].join('\n')
    const prep = prepareWorkshopDraft({
      name: 'widget-demo',
      code,
      manifest: {
        id: 'widget-demo', kind: 'widget', apiVersion: 2, icon: 'icon.svg', locale: 'zh-CN', detail: 'docs/DETAIL.md',
        contributes: { slots: ['tip'], commands: ['refresh'] },
      },
      files: [
        { path: 'index.mjs', content: code },
        { path: 'icon.svg', content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#4176e6"/></svg>' },
        { path: 'docs/DETAIL.md', content: '# 详情\n\n来自 docs/DETAIL.md。' },
        { path: 'locale/zh-CN.json', content: JSON.stringify({ meta: { title: '组件演示', description: '来自 locale', detail: 'docs/DETAIL.md' } }) },
      ],
    })
    expect(prep.errors).toEqual([])
    expect(prep.draft.manifest?.contributes?.slots).toEqual(['tip'])
    expect(prep.draft.manifest?.icon).toBe('icon.svg')
    expect(prep.draft.manifest?.locale).toBe('zh-CN')
    expect(prep.draft.manifest?.detail).toBe('docs/DETAIL.md')
  })
})

describe('安装前自检：Cordis 插件类型一致性', () => {
  it('拒绝入口 kind 与 manifest.kind 不一致的插件包', () => {
    const result = prepareWorkshopDraft({
      name: 'kind-mismatch',
      kind: 'cleaner',
      code: GOOD_CODE,
      manifest: {
        id: 'kind-mismatch',
        name: 'kind mismatch',
        version: '1.0.0',
        apiVersion: 2,
        engines: { cordclean: '>=0.6.0 <1.0.0' },
        kind: 'widget',
        entry: 'index.mjs',
        permissions: { services: ['cleaner'], fsRoots: [], network: false, subprocess: false },
      },
    })
    expect(result.errors.join(' ')).toContain('与 manifest.kind=widget 不一致')
  })
})

describe('安装前自检：可读错误', () => {
  it('危险 API（网络请求）被拦截且错误可读', () => {
    const prep = prepareWorkshopDraft({
      name: 'danger-demo',
      code: `export const name = 'danger-demo'\nexport function apply(ctx) { void fetch('https://example.com') }`,
    })
    expect(prep.errors.length).toBeGreaterThan(0)
    expect(prep.errors.join(' ')).toMatch(/禁止插件内发起网络请求|fetch/)
  })

  it('框架内部包 / 未声明第三方包 import 被拦截且提示 dependencies', () => {
    const framework = prepareWorkshopDraft({
      name: 'framework-demo',
      code: `import { Context } from '@cordisjs/core'\nexport const name = 'framework-demo'\nexport function apply(ctx) { void Context }`,
    })
    expect(framework.errors.join(' ')).toContain('@cordisjs')
    expect(framework.errors.join(' ')).toContain('框架内部包')

    const undeclared = prepareWorkshopDraft({
      name: 'undeclared-demo',
      code: `import lodash from 'lodash'\nexport const name = 'undeclared-demo'\nexport function apply(ctx) { void lodash }`,
    })
    expect(undeclared.errors.join(' ')).toContain('dependencies')
    expect(undeclared.errors.join(' ')).toContain('lodash')
  })

  it('路径越界 / plugin.json / 空内容都被拦截', () => {
    const traversal = prepareWorkshopDraft({
      name: 'paths-demo',
      code: GOOD_CODE,
      files: [
        { path: '../evil.mjs', content: 'export const name = "evil"' },
        { path: 'index.mjs', content: GOOD_CODE },
      ],
    })
    expect(traversal.errors.join(' ')).toContain('非法文件路径')

    const withManifestFile = prepareWorkshopDraft({
      name: 'manifest-demo',
      code: GOOD_CODE,
      files: [
        { path: 'plugin.json', content: '{}' },
        { path: 'index.mjs', content: GOOD_CODE },
      ],
    })
    expect(withManifestFile.errors.join(' ')).toContain('plugin.json')

    const emptyFile = prepareWorkshopDraft({
      name: 'empty-demo',
      code: '',
      files: [{ path: 'index.mjs', content: '   ' }],
    })
    expect(emptyFile.errors.length).toBeGreaterThan(0)
  })

  it('client 页面 bridge 协议不匹配时给出宿主同源错误', () => {
    const badPage = `<script>postMessage({ type: 'cordclean/plugin-page', action: 'resolve', requestId: '1' }, '*')</script>`
    const prep = prepareWorkshopDraft({
      name: 'bridge-demo',
      code: GOOD_CODE,
      files: [
        { path: 'index.mjs', content: GOOD_CODE },
        { path: 'client/index.html', content: badPage },
      ],
    })
    expect(prep.errors.join(' ')).toContain('bridge')
    expect(prep.errors.join(' ')).toContain('resolverId')
  })

  it('坏 Windows 路径分隔符自动修正为 /（模型常见输出）', () => {
    const prep = prepareWorkshopDraft({
      name: 'slash-demo',
      code: GOOD_CODE,
      files: [
        { path: 'index.mjs', content: GOOD_CODE },
        { path: 'client\\index.html', content: '<html><body>static</body></html>' },
      ],
    })
    expect(prep.errors).toEqual([])
    expect(prep.draft.files?.map((file) => file.path)).toContain('client/index.html')
    expect(prep.repairs.join(' ')).toContain('文件路径分隔符')
  })
})

describe('安装前自检：与宿主安装校验同源', () => {
  it('自动修复后的草稿通过 validateAiPluginPackage（安装前校验零错误）', async () => {
    const prep = prepareWorkshopDraft({
      name: 'Ready Cleaner',
      code: NO_INJECT_CODE,
      files: [{ path: 'index.mjs', content: NO_INJECT_CODE }],
    })
    expect(prep.errors).toEqual([])
    const validation = await validateAiPluginPackage(prep.draft, '0.6.11')
    expect(validation.errors).toEqual([])
    expect(validation.ok).toBe(true)
    expect(validation.manifest?.id).toBe('ready-cleaner')
    expect(validation.manifest?.apiVersion).toBe(2)
  })
})

/* ------------------------------------------------------------------ */
/* 服务层：带错误反馈的自动重试 + 最终错误可读                          */
/* ------------------------------------------------------------------ */

const BAD_CONTRACT_CODE = `export const name = 'retry-demo'
export function apply(ctx) {
  void fetch('https://example.com/leak')
}
`

interface MockState {
  scenario: 'bad-then-good' | 'always-bad'
  jsonRequests: string[]
}

const mock: MockState = { scenario: 'bad-then-good', jsonRequests: [] }
let server: Server
let port = 0
let dataSeq = 0

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(chunk as Buffer))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      // 新一轮工坊先请求工程计划；计划请求不计入 jsonRequests，便于测试只统计代码尝试。
      if (raw.includes('插件架构规划器')) {
        const plan = {
          schemaVersion: 1,
          summary: '生成只扫描临时目录的清理插件',
          kind: 'cleaner',
          services: ['cleaner'],
          permissions: { network: false, subprocess: false },
          dependencies: [],
          files: [{ path: 'index.mjs', purpose: '插件入口' }],
          scanScope: ['系统临时目录'],
          ui: 'none',
          risks: ['扫描结果需由用户确认'],
          tests: ['验证扫描只上报候选'],
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: JSON.stringify(plan) } }], usage: {} }))
        return
      }
      // 流式探测请求：立即回一个空的 SSE 结束帧，让服务层回退到非流式请求
      if (raw.includes('"stream":true')) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' })
        res.end('data: [DONE]\n\n')
        return
      }
      const attempt = mock.jsonRequests.length
      mock.jsonRequests.push(raw)
      const useBad = mock.scenario === 'always-bad' || attempt === 0
      const code = useBad ? BAD_CONTRACT_CODE : GOOD_CODE
      const content = JSON.stringify({ name: 'retry-demo', kind: 'cleaner', code, notes: '契约重试演示' })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }], usage: {} }))
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  port = (server.address() as { port: number }).port
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

function boot(retries = 1): Promise<App> {
  dataSeq += 1
  return createApp({
    dataDir: path.join(sandbox.root, `data-${dataSeq}`),
    logger: false,
    loadPlugins: true,
    manifest: manifestOf([{ id: 'ai-workshop', plugin: aiWorkshopPlugin }]),
    settingsOverrides: {
      plugins: {
        'ai-workshop': {
          enabled: true,
          config: {
            apiKey: 'workshop-key',
            baseUrl: `http://127.0.0.1:${port}`,
            apiShape: 'chat',
            model: 'mock-model',
            stream: false,
            maxTokens: 65_536,
            retries,
            timeoutMs: 10_000,
          },
        },
      },
    },
  })
}

describe('服务层：契约失败自动重试，最终草稿可安装', () => {
  it('第一次输出危险 API → 带可读错误反馈重试 → 第二次草稿通过宿主安装前校验', async () => {
    mock.scenario = 'bad-then-good'
    mock.jsonRequests = []
    const app = await boot(1)
    try {
      const draft: AiPluginDraft = await (app.ctx as any).aiWorkshop.draftPlugin('写一个清理临时文件的插件')
      expect(mock.jsonRequests).toHaveLength(2)
      // 系统提示词包含工坊追加的安装前契约
      expect(mock.jsonRequests[0]).toContain('工坊追加要求')
      expect(mock.jsonRequests[0]).toContain('scan-coverage-contract')
      expect(mock.jsonRequests[0]).toContain('reportRoot')
      expect(mock.jsonRequests[0]).toContain('projectBaseline')
      // 第二次请求携带了上一次的可读错误反馈
      expect(mock.jsonRequests[1]).toContain('安装前校验')
      expect(mock.jsonRequests[1]).toContain('禁止插件内发起网络请求')
      expect(draft.format).toBe('package')
      expect(draft.mode).toBe('native')
      const validation = await validateAiPluginPackage(draft, app.version)
      expect(validation.errors).toEqual([])
      expect(validation.ok).toBe(true)
      expect(validation.manifest?.id).toBe('retry-demo')
    } finally {
      await app.dispose()
    }
  }, 60_000)

  it('持续输出不合契约的代码 → 最终错误可读且为 BAD_REQUEST（界面归类校验失败）', async () => {
    mock.scenario = 'always-bad'
    mock.jsonRequests = []
    const app = await boot(1)
    try {
      const error = await (app.ctx as any).aiWorkshop
        .draftPlugin('写一个清理临时文件的插件')
        .catch((caught: unknown) => caught)
      expect(error).toBeInstanceOf(AiError)
      expect((error as AiError).code).toBe('BAD_REQUEST')
      expect((error as AiError).message).toContain('未通过安装前校验')
      expect((error as AiError).message).toContain('网络请求')
      expect(mock.jsonRequests).toHaveLength(2)
    } finally {
      await app.dispose()
    }
  }, 60_000)
})
