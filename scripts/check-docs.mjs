/**
 * 文档口径检查：确保 README、架构文档、论文大纲、测试设计、性能基准、
 * 内置插件清单/规则库元数据与 docs/project-facts.json 使用同一套数字和术语。
 *
 *   pnpm docs:check
 *
 * 只检查“当前口径”文档；release notes、verification、defect-log 等历史快照
 * 保留发布时数字，不在本脚本的检查范围内。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
// v0.27.0：当前口径文档中的易变数字/版本由 docs:sync 写在 <!--cc:token-->… 标记内。
// 旧口径检查只看渲染文本，因此先剥掉标记注释（标记是否过期由 docs:sync:check 单独负责）。
const stripDocMarkers = (text) =>
  text.replace(/<!--\s*cc:([A-Za-z][A-Za-z0-9-]*)\s*-->([\s\S]*?)<!--\s*\/cc:\1\s*-->/g, '$2')
const read = (relative) => stripDocMarkers(readFileSync(path.join(root, relative), 'utf8'))
const facts = JSON.parse(read('docs/project-facts.json'))
const n = {
  plugins: facts.plugins.total,
  enabled: facts.plugins.defaultEnabled,
  tasks: facts.tasks,
  rpc: facts.rpcMethods,
  testFiles: facts.tests.files,
  testCases: facts.tests.cases,
  rules: facts.rules.totalRules,
}

const failures = []
const checked = []

function requireFile(relative) {
  checked.push(relative)
  if (!existsSync(path.join(root, relative))) {
    failures.push(`${relative}: 文件不存在`)
    return ''
  }
  return read(relative)
}

function requireText(file, text, label) {
  if (!file.includes(text)) failures.push(`${label}: 缺少 “${text}”`)
}

function forbidden(file, regex, label, description) {
  if (regex.test(file)) failures.push(`${label}: 仍包含旧口径 ${description}`)
}

/* ------------------------------------------------------------------ */
/* README                                                              */
/* ------------------------------------------------------------------ */
const readme = requireFile('README.md')
requireText(readme, '基于 Cordis 插件架构的 Windows 安全清理工具', 'README 题目')
requireText(readme, `${n.plugins} 个内置插件`, 'README 插件数')
requireText(readme, `${n.rpc} 个 RPC`, 'README RPC 数')
requireText(readme, '测试规模以 [项目事实表](docs/project-facts.md) 为准', 'README 测试数来源')
requireText(readme, 'docs/project-facts.md', 'README 事实表链接')
forbidden(readme, /11 个内置插件|11 个清理插件/, 'README', '11 个插件')
forbidden(readme, /69 个 RPC|55 个 RPC/, 'README', '69/55 个 RPC')
forbidden(readme, /53 个测试文件|377 个用例|487 个用例/, 'README', '53/377/487 测试数')
forbidden(readme, /5\.4 ms|162\.6 ms|26 770|2 178|1\.84 s/, 'README', '旧 benchmark 数字')

/* ------------------------------------------------------------------ */
/* 架构文档                                                            */
/* ------------------------------------------------------------------ */
const architecture = requireFile('docs/architecture.md')
requireText(architecture, `${n.plugins} 个内置插件`, 'architecture 插件数')
requireText(architecture, '项目事实表', 'architecture RPC/测试数据来源')
requireText(architecture, '项目事实表', 'architecture 测试数来源')
requireText(architecture, 'project-facts.md', 'architecture 事实表链接')
forbidden(architecture, /55 个 RPC|69 个 RPC/, 'architecture', '55/69 个 RPC')
forbidden(architecture, /11 个插件|11 个清理插件/, 'architecture', '11 个插件')
forbidden(architecture, /487 个用例/, 'architecture', '487 个用例')
forbidden(architecture, /162\.6 ms|2 178 文件|1\.84 s/, 'architecture', '旧 benchmark 数字')

/* ------------------------------------------------------------------ */
/* 论文大纲                                                            */
/* ------------------------------------------------------------------ */
const thesis = requireFile('docs/thesis-outline.md')
requireText(thesis, '基于 Cordis 插件架构的 Windows 安全清理工具', 'thesis 题目')
requireText(thesis, `${n.plugins} 个内置插件`, 'thesis 插件数')
requireText(thesis, `${n.testCases} 个自动化用例`, 'thesis 测试数')
requireText(thesis, '六层删除安全链', 'thesis 安全模型')
requireText(thesis, 'docs/benchmark.md', 'thesis benchmark 链接')
forbidden(thesis, /11 个内置插件|11 个插件/, 'thesis', '11 个插件')
forbidden(thesis, /487 个自动化用例|487 个测试/, 'thesis', '487 个用例')
forbidden(thesis, /三层安全模型/, 'thesis', '三层安全模型')
forbidden(thesis, /5\.4 ms|162\.6 ms|26 770|2 178|1\.84 s/, 'thesis', '旧 benchmark 数字')
forbidden(thesis, /共 29 个|D-01~D-29/, 'thesis', '旧缺陷数')

/* ------------------------------------------------------------------ */
/* 贡献指南                                                            */
/* ------------------------------------------------------------------ */
// CONTRIBUTING 声明的是「当前版本 + 测试基线」。它此前不在任何门禁列表里，
// 于是从 v0.6.15 起再没人改过（曾长期停在 0.6.15 / 107 文件 / 946 用例）。
// 这里与 README 同级强校验：版本号必须等于 package.json，测试基线必须等于事实表。
const contributing = requireFile('CONTRIBUTING.md')
const pkgVersion = JSON.parse(read('package.json')).version
requireText(contributing, `当前版本：\`${pkgVersion}\``, 'CONTRIBUTING 版本号')
requireText(contributing, `${n.testFiles} 个测试文件 / ${n.testCases} 个用例`, 'CONTRIBUTING 测试基线')
requireText(contributing, 'docs/project-facts.md', 'CONTRIBUTING 事实表链接')

/* ------------------------------------------------------------------ */
/* 测试设计                                                            */
/* ------------------------------------------------------------------ */
const testPlan = requireFile('docs/test-plan.md')
requireText(testPlan, '当前测试规模请以 `pnpm facts` 重新生成的 [项目事实表](project-facts.md) 为准', 'test-plan 测试数来源')
requireText(testPlan, 'docs/project-facts.md', 'test-plan 事实表链接')
forbidden(testPlan, /487 个用例/, 'test-plan', '487 个用例')

/* ------------------------------------------------------------------ */
/* 性能基准                                                            */
/* ------------------------------------------------------------------ */
const benchmark = requireFile('docs/benchmark.md')
requireText(benchmark, '历史快照', 'benchmark 历史快照标记')
requireText(benchmark, `${n.tasks} 个任务`, 'benchmark 任务数')
requireText(benchmark, 'docs/benchmark.json', 'benchmark JSON 说明')

/* ------------------------------------------------------------------ */
/* 导师简报（HTML 片段）                                               */
/* ------------------------------------------------------------------ */
const mentorHtml = []
for (const file of ['01-head.html', '02-body-a.html', '03-body-b.html', '04-body-c.html', '05-script.html']) {
  const relative = `docs/mentor-brief/${file}`
  const html = requireFile(relative)
  mentorHtml.push(html)
  forbidden(html, /487/, relative, '487')
  forbidden(html, /11 个内置插件|11 个插件|11 个\b|全部 11|显示 11 \/ 11/, relative, '11 个插件')
  forbidden(html, /55 个 RPC|55 个方法/, relative, '55 个 RPC')
  forbidden(html, /39 个清理任务|39 个任务|39 个清理能力/, relative, '39 个任务')
  forbidden(html, /271 条规则/, relative, '271 条规则')
  forbidden(html, /2591 次提交|151<small>次|14<small>个/, relative, '旧提交/缺陷数')
  forbidden(html, /5\.4 ms|162\.6 ms|26,?770|2,?178|1\.84 s|35\.9k|1\.29 ms|366 MB|132\.2 MB/, relative, '旧 benchmark 数字')
}
requireText(mentorHtml.join('\n'), `${n.testCases}`, 'mentor-brief 测试数')

/* ------------------------------------------------------------------ */
/* 开题对齐表与 benchmark JSON                                         */
/* ------------------------------------------------------------------ */
const alignment = requireFile('docs/proposal-alignment.md')
requireText(alignment, '开题报告', 'alignment 标题')
requireText(alignment, 'CleanTicket', 'alignment 术语')
requireText(alignment, 'D1', 'alignment 待补差异')

const benchmarkJson = JSON.parse(requireFile('docs/benchmark.json'))
if (!Array.isArray(benchmarkJson.rows) || benchmarkJson.rows.length === 0) {
  failures.push('docs/benchmark.json: rows 为空')
}

/* ------------------------------------------------------------------ */
/* package.json 描述                                                   */
/* ------------------------------------------------------------------ */
const pkg = JSON.parse(requireFile('package.json'))
requireText(pkg.description ?? '', '基于 Cordis 插件架构的 Windows 安全清理工具', 'package.json 描述')

/* ------------------------------------------------------------------ */
/* 内置插件包元数据：包版本必须与运行时插件版本一致，依赖声明与核心对齐 */
/* ------------------------------------------------------------------ */
const pluginRoot = path.join(root, 'packages/plugins')
const corePkg = JSON.parse(read('packages/core/package.json'))
const sharedPkg = JSON.parse(read('packages/shared/package.json'))
const coreSchemastery = corePkg.dependencies?.schemastery
for (const id of readdirSync(pluginRoot).sort()) {
  const packageFile = `packages/plugins/${id}/package.json`
  const sourceFile = `packages/plugins/${id}/src/index.ts`
  if (!existsSync(path.join(root, packageFile)) || !existsSync(path.join(root, sourceFile))) {
    failures.push(`${id}: 内置插件缺少 package.json 或 src/index.ts`)
    continue
  }
  const pluginPackage = JSON.parse(read(packageFile))
  const source = read(sourceFile)
  const runtimeVersion = source.match(/version:\s*'([^']+)'/)?.[1] ?? source.match(/export\s+const\s+version\s*=\s*'([^']+)'/)?.[1]
  if (!runtimeVersion || pluginPackage.version !== runtimeVersion) {
    failures.push(`${id}: package.json 版本 ${pluginPackage.version ?? '(缺失)'} 与运行时版本 ${runtimeVersion ?? '(缺失)'} 不一致`)
  }
  if (pluginPackage.dependencies?.schemastery !== coreSchemastery) {
    failures.push(`${id}: schemastery 依赖声明应与 core 一致（${coreSchemastery}）`)
  }
  if (pluginPackage.dependencies?.cordis && pluginPackage.dependencies.cordis !== sharedPkg.peerDependencies?.cordis) {
    failures.push(`${id}: cordis 依赖与 shared peerDependency 不一致`)
  }
}

/* ------------------------------------------------------------------ */
/* v0.17.0：自动派生项目基线 + 提示词 / 工坊上下文口径检查                 */
/* ------------------------------------------------------------------ */
const baselineFile = 'packages/shared/src/project-baseline.generated.json'
let baseline
if (!existsSync(path.join(root, baselineFile))) {
  failures.push(`${baselineFile}: 缺少自动派生项目基线，请先运行 pnpm facts`)
  baseline = {}
} else {
  checked.push(baselineFile)
  try {
    baseline = JSON.parse(read(baselineFile))
  } catch (error) {
    failures.push(`${baselineFile}: 不是合法 JSON（${error.message}）`)
    baseline = {}
  }
}
const expectedFacts = {
  plugins: facts.plugins.total,
  defaultEnabledPlugins: facts.plugins.defaultEnabled,
  activePlugins: facts.plugins.activeAtRuntime,
  tasks: facts.tasks,
  rpcMethods: facts.rpcMethods,
  ruleCategories: facts.rules.totalCategories,
  rules: facts.rules.totalRules,
  testFiles: facts.tests.files,
  testCases: facts.tests.cases,
}
if (baseline.version !== facts.version || baseline.version !== pkg.version) {
  failures.push(`${baselineFile}: version=${baseline.version ?? '(缺失)'} 与 facts=${facts.version}/package=${pkg.version} 不一致，请运行 pnpm facts`)
}
if (baseline.asOf !== `v${facts.version}`) {
  failures.push(`${baselineFile}: asOf=${baseline.asOf ?? '(缺失)'} 应为 v${facts.version}，请运行 pnpm facts`)
}
for (const [key, expected] of Object.entries(expectedFacts)) {
  if (baseline.facts?.[key] !== expected) failures.push(`${baselineFile}: facts.${key}=${baseline.facts?.[key]} 与当前事实表 ${expected} 不一致，请运行 pnpm facts`)
}
if (baseline.capabilities?.runtimeGuard) {
  if (baseline.capabilities.runtimeGuard.osSandbox !== false) failures.push(`${baselineFile}: runtimeGuard.osSandbox 仍应为 false（当前没有 OS 级沙箱）`)
  if (baseline.capabilities.runtimeGuard.scope !== 'legacy-worker') failures.push(`${baselineFile}: runtimeGuard.scope 应为 legacy-worker`)
}
if (baseline.capabilities?.nativeRuntime !== 'os-sandbox-external') {
  failures.push(`${baselineFile}: nativeRuntime 应为 os-sandbox-external（外部 cleaner/widget/active 默认 OS 沙箱子进程，helper 缺失回退 worker；内置全部 worker；desktop/integration 进程内）`)
}
if (baseline.capabilities?.nativeWorker) {
  const nw = baseline.capabilities.nativeWorker
  if (nw.transport !== 'os-sandbox' || nw.fallbackTransport !== 'worker_threads') failures.push(`${baselineFile}: nativeWorker.transport/fallbackTransport 应为 os-sandbox/worker_threads`)
  if (JSON.stringify(nw.externalKinds) !== JSON.stringify(['cleaner', 'widget', 'active'])) failures.push(`${baselineFile}: nativeWorker.externalKinds 应为 cleaner/widget/active`)
  if (JSON.stringify(nw.inProcessKinds) !== JSON.stringify(['desktop', 'integration'])) failures.push(`${baselineFile}: nativeWorker.inProcessKinds 应为 desktop/integration`)
  if (nw.builtinInProcess !== false || nw.rpcFacade !== true || nw.hostSoleDeleter !== true) {
    failures.push(`${baselineFile}: nativeWorker 能力标记与当前实现不符（内置全部 worker / RPC façade / 宿主唯一删除入口）`)
  }
  const osb = nw.osSandbox
  if (!osb || osb.production !== true || osb.scope !== 'external-v2' || osb.defaultMode !== 'auto' || osb.requiredMode !== 'required' || osb.disableMode !== 'off') {
    failures.push(`${baselineFile}: nativeWorker.osSandbox 能力标记缺失或与 v0.28.0 生产策略不符`)
  }
  const enforced = Array.isArray(osb?.enforced) ? osb.enforced.join(',') : ''
  const notEnforced = Array.isArray(osb?.notEnforced) ? osb.notEnforced.join(',') : ''
  for (const required of [
    'write-delete-acl',
    'low-integrity',
    'file-delete-child-deny',
    'job-object',
    'kill-on-close',
    'process-memory-limit',
    'suspended-create-before-job-assign',
  ]) {
    if (!enforced.includes(required)) failures.push(`${baselineFile}: nativeWorker.osSandbox.enforced 缺少 ${required}`)
  }
  for (const residual of ['read', 'network', 'node-child-process']) {
    if (!notEnforced.includes(residual)) failures.push(`${baselineFile}: nativeWorker.osSandbox.notEnforced 必须如实包含 ${residual}`)
  }
} else {
  failures.push(`${baselineFile}: 缺少 capabilities.nativeWorker 能力标记`)
}
if (baseline.capabilities?.testkit && (baseline.capabilities.testkit.executesPluginCode !== false || baseline.capabilities.testkit.installsDependencies !== false || baseline.capabilities.testkit.isSandbox !== false)) {
  failures.push(`${baselineFile}: testkit 能力标记与当前实现不符（不执行代码/不安装依赖/非沙箱）`)
}
if (baseline.capabilities?.staticContract && (baseline.capabilities.staticContract.coversAllServerScripts !== true || baseline.capabilities.staticContract.isSandbox !== false)) {
  failures.push(`${baselineFile}: staticContract 能力标记与当前实现不符（覆盖全部服务端脚本/非沙箱）`)
}
// SDK 基线与 package/facts 版本必须同步；改了共享契约后若忘记 sdk:generate 会在这里被拦住。
if (existsSync(path.join(root, 'sdk/generated/meta.json'))) {
  const sdkMeta = JSON.parse(read('sdk/generated/meta.json'))
  if (sdkMeta.projectVersion !== facts.version) failures.push(`sdk/generated/meta.json: projectVersion=${sdkMeta.projectVersion} 与 facts=${facts.version} 不一致，请运行 pnpm sdk:generate`)
}

// 提示词 / 工坊上下文源文件：必须使用自动派生基线，不得手写旧版本/旧事实。
const aiProfile = read('packages/plugins/ai/src/profile.ts')
const draftPromptSource = read('packages/plugins/ai/src/draft.ts')
const workshopContract = read('packages/plugins/ai-workshop/src/contract.ts')
const workshopService = read('packages/plugins/ai-workshop/src/index.ts')
const aiPromptsDoc = requireFile('docs/ai-prompts.md')
const currentBaselineDoc = requireFile('docs/current-baseline.md')

const advisorContract = Number(aiProfile.match(/AI_ADVISOR_PROMPT_CONTRACT_VERSION\s*=\s*(\d+)/)?.[1] ?? 0)
const workshopSchema = Number(workshopContract.match(/WORKSHOP_CONTEXT_SCHEMA_VERSION\s*=\s*(\d+)/)?.[1] ?? 0)
if (!advisorContract || advisorContract !== baseline.promptContracts?.aiAdvisor) {
  failures.push(`packages/plugins/ai/src/profile.ts: AI_ADVISOR_PROMPT_CONTRACT_VERSION=${advisorContract || '(缺失)'} 与派生基线 ${baseline.promptContracts?.aiAdvisor ?? '(缺失)'} 不一致；请运行 pnpm facts`)
}
if (!workshopSchema || workshopSchema !== baseline.promptContracts?.workshopContextSchema) {
  failures.push(`packages/plugins/ai-workshop/src/contract.ts: WORKSHOP_CONTEXT_SCHEMA_VERSION=${workshopSchema || '(缺失)'} 与派生基线 ${baseline.promptContracts?.workshopContextSchema ?? '(缺失)'} 不一致；请运行 pnpm facts`)
}
if (!aiProfile.includes('PROJECT_BASELINE.asOf') || !aiProfile.includes('CURRENT_RULE_SCHEMA_VERSION')) {
  failures.push('packages/plugins/ai/src/profile.ts: 提示词必须引用 PROJECT_BASELINE.asOf 与 CURRENT_RULE_SCHEMA_VERSION（自动派生基线/规则 schema），不得手写当前版本')
}
if (!aiProfile.includes('validateRules') || !aiProfile.includes('normalizeRuleSchema')) {
  failures.push('packages/plugins/ai/src/profile.ts: 提示词缺少规则 schema 校验契约（validateRules / normalizeRuleSchema）')
}
if (!draftPromptSource.includes('PROJECT_BASELINE.asOf') || !draftPromptSource.includes('PROJECT_BASELINE.facts.')) {
  failures.push('packages/plugins/ai/src/draft.ts: PLUGIN_SYSTEM_PROMPT 必须从 PROJECT_BASELINE 派生项目基线，不得手写版本/计数')
}
if (!workshopContract.includes('asOf: PROJECT_BASELINE.asOf') || !workshopContract.includes('facts: PROJECT_BASELINE.facts')) {
  failures.push('packages/plugins/ai-workshop/src/contract.ts: projectBaseline 必须使用 PROJECT_BASELINE.asOf / PROJECT_BASELINE.facts')
}
if (!workshopContract.includes('PROJECT_BASELINE.source')) {
  failures.push('packages/plugins/ai-workshop/src/contract.ts: projectBaseline.focus 必须说明事实来源（PROJECT_BASELINE.source）')
}
if (!workshopService.includes('PROJECT_BASELINE.asOf') || !workshopService.includes('PROJECT_BASELINE.facts.')) {
  failures.push('packages/plugins/ai-workshop/src/index.ts: 工程规划 prompt 必须引用 PROJECT_BASELINE，不得手写当前版本/计数')
}
// 过期基线 / 硬编码 asOf：提示词与工坊上下文源文件中不允许再出现。
for (const [label, text] of [
  ['packages/plugins/ai/src/profile.ts', aiProfile],
  ['packages/plugins/ai/src/draft.ts', draftPromptSource],
  ['packages/plugins/ai-workshop/src/contract.ts', workshopContract],
  ['packages/plugins/ai-workshop/src/index.ts', workshopService],
]) {
  if (/round46|第四十六轮|2026-11-30/.test(text)) failures.push(`${label}: 仍包含过期项目基线（round46/第四十六轮/2026-11-30）`)
  if (/asOf:\s*['"](?:v?\d|round)/.test(text)) failures.push(`${label}: 仍硬编码 projectBaseline.asOf（应使用 PROJECT_BASELINE.asOf）`)
  // 注释里可以记录实现版本；但字符串/提示词代码中不应再写死当前基线版本。
  const codeText = text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1')
  if (codeText.includes(`v${facts.version}`)) {
    failures.push(`${label}: 提示词/上下文代码中不应硬编码当前基线版本 ${facts.version}；请使用 PROJECT_BASELINE.asOf`)
  }
}
const requiredWorkshopBoundaries = [
  ['packages/plugins/ai/src/draft.ts', draftPromptSource],
  ['packages/plugins/ai-workshop/src/contract.ts', workshopContract],
]
for (const [label, text] of requiredWorkshopBoundaries) {
  for (const keyword of ['pnpm plugin:test', 'legacy worker', 'native Cordis']) {
    if (!text.includes(keyword)) failures.push(`${label}: 缺少最新边界关键词 “${keyword}”`)
  }
  if (!/OS 沙箱|OS 级隔离/.test(text)) failures.push(`${label}: 缺少 native 未 Worker 化/非 OS 沙箱边界声明`)
}
// docs/ai-prompts.md 与源码、基线版本必须一致。
requireText(aiPromptsDoc, `适用版本：v${facts.version}`, 'docs/ai-prompts.md 适用版本')
requireText(aiPromptsDoc, `提示词契约版本：${advisorContract}`, 'docs/ai-prompts.md 提示词契约版本')
requireText(aiPromptsDoc, 'PROJECT_BASELINE', 'docs/ai-prompts.md 自动派生基线说明')
requireText(aiPromptsDoc, 'project-baseline.generated.json', 'docs/ai-prompts.md 自动派生基线文件')
requireText(aiPromptsDoc, 'WORKSHOP_CONTEXT_SCHEMA_VERSION', 'docs/ai-prompts.md 工坊上下文 schema 说明')
for (const match of aiPromptsDoc.matchAll(/提示词契约版本[：:]\s*(\d+)/g)) {
  if (Number(match[1]) !== advisorContract) failures.push(`docs/ai-prompts.md: 出现旧提示词契约版本 ${match[1]}（当前 ${advisorContract}）`)
}
if (/round46|第四十六轮|2026-11-30/.test(aiPromptsDoc)) failures.push('docs/ai-prompts.md: 不应再包含过期项目基线数字/轮次（最多保留“已从旧 round46 清理”的说明时也请不要引用为当前事实）')
// 当前基线文档、README、benchmark 与版本同步。
requireText(currentBaselineDoc, `v${facts.version}`, 'docs/current-baseline.md 当前版本')
requireText(readme, `当前版本 \`${facts.version}\``, 'README 当前版本')
requireText(benchmark, `当前 ${facts.version} 源码`, 'docs/benchmark.md 当前版本引用')
requireText(alignment, `当前版本 v${facts.version}`, 'docs/proposal-alignment.md 当前版本')

/* ------------------------------------------------------------------ */
/* v0.18.0：规则数口径（规则数据 / 内置清单 / 生成物 / 当前文档）          */
/* ------------------------------------------------------------------ */
const ruleFacts = facts.rules ?? {}
for (const key of ['catalogCategories', 'catalogRules', 'extraCategories', 'extraRules', 'totalCategories', 'totalRules']) {
  if (!Number.isInteger(ruleFacts[key])) failures.push(`docs/project-facts.json: rules.${key} 缺失或不是整数；请运行 pnpm facts`)
}
const ruleCatalog = `catalog ${ruleFacts.catalogCategories} 类/${ruleFacts.catalogRules} 条`
const ruleExtra = `extra ${ruleFacts.extraCategories} 类/${ruleFacts.extraRules} 条`
const ruleTotal = `${ruleFacts.totalCategories} 类 / ${ruleFacts.totalRules} 条`

// 1) 内置插件信任清单与生成的 manifest.ts：rule-pack 描述必须与 facts 规则数一致。
const builtinFile = 'scripts/plugins/builtin-plugins.json'
const builtinRaw = requireFile(builtinFile)
const manifestFile = 'packages/core/src/manifest.ts'
const manifestRaw = requireFile(manifestFile)
let builtinConfig
if (builtinRaw) {
  try {
    builtinConfig = JSON.parse(builtinRaw)
  } catch (error) {
    failures.push(`${builtinFile}: 不是合法 JSON（${error.message}）`)
  }
}
const rulePackEntry = Array.isArray(builtinConfig?.plugins)
  ? builtinConfig.plugins.find((plugin) => plugin.id === 'rule-pack')
  : undefined
if (builtinConfig && !rulePackEntry) failures.push(`${builtinFile}: 未找到 id=rule-pack 的内置插件条目`)
const rulePackDescription = typeof rulePackEntry?.description === 'string' ? rulePackEntry.description : ''
if (rulePackEntry && !rulePackDescription) failures.push(`${builtinFile}: rule-pack 缺少 description`)
if (rulePackEntry) {
  requireText(rulePackDescription, ruleCatalog, `${builtinFile} rule-pack 规则数`)
  requireText(rulePackDescription, ruleExtra, `${builtinFile} rule-pack 规则数`)
}
requireText(manifestRaw, ruleCatalog, `${manifestFile} rule-pack 规则数`)
requireText(manifestRaw, ruleExtra, `${manifestFile} rule-pack 规则数`)
if (rulePackDescription) {
  const escapedDescription = rulePackDescription.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  const expectedLine = `description: '${escapedDescription}'`
  if (!manifestRaw.includes(expectedLine)) {
    failures.push(`${manifestFile}: rule-pack description 与 ${builtinFile} 不一致（请运行 pnpm plugins:generate；期望包含 “${expectedLine}”）`)
  }
}

// 2) extra.json 的 description 不得写死旧规则数；若写“N 条基础规则”，N 必须等于 catalogRules。
const extraFile = 'packages/plugins/rule-pack/rules/extra.json'
const extraRaw = requireFile(extraFile)
let extraConfig
if (extraRaw) {
  try {
    extraConfig = JSON.parse(extraRaw)
  } catch (error) {
    failures.push(`${extraFile}: 不是合法 JSON（${error.message}）`)
  }
}
if (extraConfig) {
  const extraDescription = typeof extraConfig.description === 'string' ? extraConfig.description : ''
  if (!extraDescription) failures.push(`${extraFile}: 缺少 description`)
  const hardcodedBaseCount = extraDescription.match(/(\d+)\s*条基础规则/)
  if (hardcodedBaseCount && Number(hardcodedBaseCount[1]) !== ruleFacts.catalogRules) {
    failures.push(`${extraFile}: description 写“${hardcodedBaseCount[0]}”，与 facts.rules.catalogRules=${ruleFacts.catalogRules} 不一致（规则数漂移）`)
  }
  forbidden(extraDescription, /(?<!\d)271(?!\d)/, `${extraFile} description`, '271')
}

// 3) 当前口径文档：规则数锚点必须由 facts.rules 派生。
const pluginAuthoring = requireFile('docs/plugin-authoring.md')
const rulesReport = requireFile('docs/rules-report.md')
const projectFactsDoc = requireFile('docs/project-facts.md')

requireText(readme, `**${ruleFacts.catalogCategories} 个分类 / ${ruleFacts.catalogRules} 条规则**`, 'README catalog 规则数')
requireText(readme, `**${ruleFacts.extraCategories} 个分类 / ${ruleFacts.extraRules} 条规则**`, 'README extra 规则数')
requireText(readme, `合计 ${ruleTotal}`, 'README 规则合计')

requireText(architecture, `**${ruleFacts.catalogCategories} 个分类 / ${ruleFacts.catalogRules} 条规则**`, 'architecture catalog 规则数')
requireText(architecture, `${ruleFacts.extraCategories} 个分类 / ${ruleFacts.extraRules} 条规则`, 'architecture extra 规则数')
requireText(architecture, `两套合计 ${ruleTotal}`, 'architecture 规则合计')

requireText(
  pluginAuthoring,
  `catalog ${ruleFacts.catalogCategories} 类 / ${ruleFacts.catalogRules} 条 + extra ${ruleFacts.extraCategories} 类 / ${ruleFacts.extraRules} 条，合计 ${ruleTotal}`,
  'plugin-authoring 规则数',
)

requireText(rulesReport, `规模：${ruleFacts.totalCategories} 个分类 / ${ruleFacts.totalRules} 条规则`, 'rules-report 规则数')
requireText(currentBaselineDoc, `${ruleFacts.totalRules} 条规则`, 'current-baseline 规则数')
requireText(
  projectFactsDoc,
  `${ruleTotal}（catalog ${ruleFacts.catalogCategories} 类/${ruleFacts.catalogRules} 条 + extra ${ruleFacts.extraCategories} 类/${ruleFacts.extraRules} 条）`,
  'project-facts 规则数',
)

// 4) 旧口径不得在当前口径文件中复活；历史 release notes / verification / CHANGELOG / defect-log 不在范围内。
//
//    这里维护一份集中的「过期数字黑名单」，而不是每轮只补某几个具体字面量：
//    v0.20.2 审查发现，旧实现只拦 271/401 两个规则数，于是 306 条、946 用例、107 文件、
//    71 文件/716 用例 这些同样过期的口径一直留在 README / CONTRIBUTING / 论文大纲里，
//    门禁全绿但文档已经和源码脱节。新增一轮口径变化时，请把被替代的旧值加到这里。
const CURRENT_SCOPE_FILES = [
  ['README.md', readme],
  ['CONTRIBUTING.md', contributing],
  ['docs/architecture.md', architecture],
  ['docs/thesis-outline.md', thesis],
  ['docs/plugin-authoring.md', pluginAuthoring],
  ['docs/rules-report.md', rulesReport],
  ['docs/current-baseline.md', currentBaselineDoc],
  ['docs/project-facts.md', projectFactsDoc],
  ['docs/ai-prompts.md', aiPromptsDoc],
  [builtinFile, builtinRaw],
  [manifestFile, manifestRaw],
  [extraFile, extraRaw],
]

const STALE_CLAIMS = [
  [/(?<!\d)(?:271|401)\s*条/, '271 条/401 条（规则数旧口径；当前 448 条）'],
  [/306\s*条/, '306 条（规则数旧口径；当前 448 条）'],
  // 注：catalog 当前合法为 31 个分类（catalog 31 类/318 条），不能再把“31 类”一律判旧口径。
  [/(?<!\d)946\s*个?(?:自动化)?用例/, '946 用例（测试基线旧口径；当前 1339 用例）'],
  [/(?<!\d)716\s*个?(?:自动化)?用例/, '716 用例（测试基线旧口径；当前 1180 用例）'],
  [/(?<!\d)107\s*个测试文件/, '107 个测试文件（测试基线旧口径；当前 143 个）'],
  [/(?<!\d)71\s*(?:个)?文件\s*\/\s*716/, '71 文件 / 716 用例（测试基线旧口径）'],
  [/(?<!\d)487\s*个?(?:自动化)?用例/, '487 用例（测试基线旧口径）'],
]

for (const [label, text] of CURRENT_SCOPE_FILES) {
  for (const [regex, description] of STALE_CLAIMS) forbidden(text, regex, label, description)
}

// 5) 性能数字必须带代码版本或明确标注为历史快照，防止再把 v0.6.10 的 benchmark
//    换个日期当成「最近一次重测」引用（v0.20.2 审查在论文大纲里发现过这种写法）。
for (const [label, text] of [
  ['README.md', readme],
  ['docs/architecture.md', architecture],
  ['docs/thesis-outline.md', thesis],
]) {
  const mentionsSnapshot = /v0\.6\.10|历史快照|快照生成于/.test(text)
  const hasBenchmarkNumbers = /(?:25\s?786|2\s?031|167\.6\s*ms)/.test(text)
  if (hasBenchmarkNumbers && !mentionsSnapshot) {
    failures.push(`${label}: 引用了 benchmark 数字但未标注代码版本或历史快照（须写 v0.6.10 / 快照生成于 / 历史快照 之一）`)
  }
}

if (failures.length) {
  console.error('\n文档口径检查失败：')
  for (const failure of failures) console.error('  - ' + failure)
  console.error(`\n共检查 ${checked.length} 个文件；请先运行 pnpm facts（及必要的生成命令，如 pnpm plugins:generate），再按 docs/project-facts.md 修改文档。`)
  process.exit(1)
}
console.log(`docs:check 通过（${checked.length} 个文件）；facts snapshot：${n.plugins} 插件 / ${n.tasks} 任务 / ${n.rpc} RPC / ${n.testFiles} 测试文件 / ${n.testCases} 用例 / ${n.rules} 条规则（需结合 project-facts.md 生成时间判断是否为当前口径）`)
