/**
 * 生成或校验项目事实表（docs/project-facts.json / docs/project-facts.md / 派生基线）。
 *
 *   pnpm facts        # 重新生成三份生成物
 *   pnpm facts:check  # 只读校验已提交生成物是否漂移（不写任何文件）
 *
 * 目的：把「插件数、任务数、RPC 数、测试文件/用例数、规则条数」从源码和
 * 测试运行器中直接算出来，避免 README、论文大纲、导师材料各自维护一套数字。
 * 历史文档（release notes / verification）保留发布时口径，不回改。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createApp } from '@cordclean/core'
import { CURRENT_RULE_SCHEMA_VERSION, PLUGIN_API_VERSION } from '@cordclean/shared'

const root = process.cwd()
const read = (relative: string) => readFileSync(path.join(root, relative), 'utf8')
const readJson = (relative: string) => JSON.parse(read(relative))
const checkOnly = process.argv.includes('--check')

function gitCommit(): string {
  try {
    const bin = process.platform === 'win32' ? 'git.exe' : 'git'
    return execFileSync(bin, ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
  } catch {
    return 'unknown'
  }
}

function countVitestCases(configFile?: string): number {
  // 直接调用本地 vitest 入口 + 当前 node。Windows 上 `pnpm.cmd` 是批处理 shim，
  // execFileSync 无法直接启动（EINVAL），以前会静默回退到静态计数、导致口径悄悄漂移。
  const vitestEntry = path.join(root, 'node_modules', 'vitest', 'vitest.mjs')
  try {
    const args = [vitestEntry, 'list', '--json']
    if (configFile) args.push('--config', configFile)
    const stdout = execFileSync(process.execPath, args, {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const start = stdout.indexOf('[')
    if (start < 0) throw new Error('vitest list 未返回 JSON')
    const parsed = JSON.parse(stdout.slice(start))
    return Array.isArray(parsed) ? parsed.length : 0
  } catch (error) {
    console.warn('无法从 vitest list 读取用例数，回退到静态统计：' + String(error))
    const files = readdirSync(path.join(root, 'tests')).filter((file) => file.endsWith('.test.ts'))
    return files.reduce((sum, file) => {
      const text = readFileSync(path.join(root, 'tests', file), 'utf8')
      return sum + (text.match(/\b(it|test)(?:\.(?:only|skip|todo))?\s*\(/g)?.length ?? 0)
    }, 0)
  }
}

const pkg = readJson('package.json')
const manifestSource = read('packages/core/src/manifest.ts')
// 内置插件清单的唯一生成源是 scripts/plugins/builtin-plugins.json；manifest.ts 是它生成的产物。
// （旧实现靠正则解析 manifest.ts，清单格式一调整就把 defaultEnabled/ids 误算成 0/[]。）
const builtinSource = readJson('scripts/plugins/builtin-plugins.json') as { plugins?: Array<{ id?: string; defaultEnabled?: boolean }> }
const pluginEntries = Array.isArray(builtinSource.plugins)
  ? builtinSource.plugins
      .map((entry) => ({ id: String(entry.id ?? ''), defaultEnabled: entry.defaultEnabled !== false }))
      .filter((entry) => entry.id)
  : [...manifestSource.matchAll(/^ {2}\{\n([\s\S]*?)^ {2}\},?$/gm)]
      .map((match) => ({
        id: match[1].match(/\bid:\s*'([^']+)'/)?.[1] ?? '',
        defaultEnabled: !/defaultEnabled:\s*false/.test(match[1]),
      }))
      .filter((entry) => entry.id)
const pluginIds = pluginEntries.map((entry) => entry.id)
const defaultEnabledPlugins = pluginEntries.filter((entry) => entry.defaultEnabled).length

const rpcSource = read('packages/shared/src/rpc.ts')
const apiMapBody = rpcSource.match(/export interface ApiMap \{([\s\S]*?)\n\}/)?.[1] ?? ''
const rpcMethods = [...apiMapBody.matchAll(/^\s+'([^']+)':\s*\{/gm)].map((match) => match[1])

const testFiles = readdirSync(path.join(root, 'tests')).filter((file) => file.endsWith('.test.ts')).length
// 全量测试排除了会长时间同步占用 worker 的生成器测试；专项门禁用独立配置运行，
// 事实表把两边用例数相加，避免 README/论文口径少算。
const testCases = countVitestCases() + countVitestCases('vitest.generator.config.ts')

const catalog = readJson('packages/plugins/rule-pack/rules/catalog.json') as { categories?: unknown }
const extra = readJson('packages/plugins/rule-pack/rules/extra.json') as { categories?: unknown }
const categoriesOf = (data: { categories?: unknown }): Array<{ rules?: unknown[] }> =>
  Array.isArray(data.categories) ? (data.categories as Array<{ rules?: unknown[] }>) : Object.values(data.categories ?? {}) as Array<{ rules?: unknown[] }>
const catalogCategories = categoriesOf(catalog)
const extraCategories = categoriesOf(extra)
const ruleCount = (categories: Array<{ rules?: unknown[] }>) =>
  categories.reduce((sum, category) => sum + (Array.isArray(category.rules) ? category.rules.length : 0), 0)

const dataDir = mkdtempSync(path.join(os.tmpdir(), 'cordclean-facts-'))
let runtimePlugins = 0
let activePlugins = 0
let tasks = 0
try {
  const app = await createApp({ dataDir, logger: false, loadPlugins: true })
  runtimePlugins = app.ctx.plugins.list().length
  activePlugins = app.ctx.plugins.list().filter((plugin) => plugin.status === 'active').length
  tasks = app.ctx.cleaner.list().length
  await app.dispose()
} finally {
  rmSync(dataDir, { recursive: true, force: true })
}

const benchmark = read('docs/benchmark.md')
const benchmarkDate = benchmark.match(/生成时间：([^\n]+)/)?.[1]?.trim() ?? 'unknown'
const benchmarkEnv = benchmark.match(/运行环境：([^\n]+)/)?.[1]?.trim() ?? 'unknown'

const facts = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  commit: gitCommit(),
  version: pkg.version,
  plugins: {
    total: runtimePlugins || pluginIds.length,
    defaultEnabled: defaultEnabledPlugins,
    activeAtRuntime: activePlugins,
    ids: pluginIds,
  },
  tasks,
  rpcMethods: rpcMethods.length,
  tests: { files: testFiles, cases: testCases },
  rules: {
    catalogCategories: catalogCategories.length,
    catalogRules: ruleCount(catalogCategories),
    extraCategories: extraCategories.length,
    extraRules: ruleCount(extraCategories),
    totalCategories: catalogCategories.length + extraCategories.length,
    totalRules: ruleCount(catalogCategories) + ruleCount(extraCategories),
  },
  benchmark: {
    file: 'docs/benchmark.md',
    snapshotDate: benchmarkDate,
    environment: benchmarkEnv,
  },
}

// 自动派生给 AI 提示词/工坊上下文使用的项目基线。只包含稳定事实与能力开关，
// 不写入 generatedAt/commit（避免无意义 churn）；docs:check 会校验它与 facts/package.json 一致。
const aiProfileSource = read('packages/plugins/ai/src/profile.ts')
const workshopContractSource = read('packages/plugins/ai-workshop/src/contract.ts')
const numberFrom = (source: string, pattern: RegExp): number => {
  const matched = source.match(pattern)?.[1]
  const value = matched === undefined ? 0 : Number(matched)
  return Number.isFinite(value) ? value : 0
}
const projectBaseline = {
  schemaVersion: 1,
  asOf: `v${facts.version}`,
  version: facts.version,
  generatedBy: 'pnpm facts',
  source: 'docs/project-facts.json',
  facts: {
    plugins: facts.plugins.total,
    defaultEnabledPlugins: facts.plugins.defaultEnabled,
    activePlugins: facts.plugins.activeAtRuntime,
    tasks: facts.tasks,
    rpcMethods: facts.rpcMethods,
    ruleCategories: facts.rules.totalCategories,
    rules: facts.rules.totalRules,
    testFiles: facts.tests.files,
    testCases: facts.tests.cases,
  },
  promptContracts: {
    aiAdvisor: numberFrom(aiProfileSource, /AI_ADVISOR_PROMPT_CONTRACT_VERSION\s*=\s*(\d+)/),
    workshopContextSchema: numberFrom(workshopContractSource, /WORKSHOP_CONTEXT_SCHEMA_VERSION\s*=\s*(\d+)/),
  },
  capabilities: {
    pluginApiVersion: PLUGIN_API_VERSION,
    ruleSchemaVersion: CURRENT_RULE_SCHEMA_VERSION,
    // v0.29.0：外部 v2 cleaner/widget/active 在 Windows 默认走 os-sandbox（独立受限子进程，
    // 参照 DSH 加固写/删边界 + Job 回收；读/网络/子进程未隔离，不是完整 OS 沙箱）；helper 不可用/回退为 worker_threads。
    // 内置 12 插件全部为可信内置 worker；desktop/integration 与旧式单文件 native 仍为 in-process。
    nativeRuntime: 'os-sandbox-external',
    runtimeGuard: { scope: 'legacy-worker', enforced: ['fs', 'network', 'subprocess'], osSandbox: false },
    nativeWorker: {
      transport: 'os-sandbox',
      fallbackTransport: 'worker_threads',
      externalKinds: ['cleaner', 'widget', 'active'],
      inProcessKinds: ['desktop', 'integration'],
      builtinInProcess: false,
      rpcFacade: true,
      hostSoleDeleter: true,
      osSandbox: {
        production: true,
        scope: 'external-v2',
        enforced: [
          'write-delete-acl',
          'low-integrity',
          'file-delete-child-deny',
          'job-object',
          'kill-on-close',
          'process-memory-limit',
          'suspended-create-before-job-assign',
        ],
        notEnforced: ['read', 'network', 'node-child-process'],
        defaultMode: 'auto',
        requiredMode: 'required',
        disableMode: 'off',
      },
    },
    staticContract: { coversAllServerScripts: true, isSandbox: false },
    testkit: { command: 'pnpm plugin:test', executesPluginCode: false, installsDependencies: false, isSandbox: false },
    incrementalWalkIndex: { scope: 'rule-pack', persistent: false, maxDirectories: 4096 },
    shellSelfHosted: true,
    clientNavMetadata: true,
    signatureMarket: false,
  },
}
const baselineText = JSON.stringify(projectBaseline, null, 2) + '\n'

const markdown = [
  '# CordClean 项目事实表',
  '',
  '> 本文件由 `pnpm facts` 从源码、`vitest list` 与规则 JSON 自动生成，**请勿手改**。',
  `> 生成时间：${facts.generatedAt}；commit：\`${facts.commit}\`；版本：\`${facts.version}\`。`,
  '> 论文、README、答辩材料引用数量时以本表为准；性能数字以 [benchmark.md](benchmark.md) 为唯一来源；历史发布说明保留发布时口径。',
  '',
  '| 项目 | 值 | 来源 |',
  '| --- | --- | --- |',
  `| 当前版本 | ${facts.version} | \`package.json\` |`,
  `| 内置插件 | ${facts.plugins.total} 个（默认启用 ${facts.plugins.defaultEnabled} 个，运行时 active ${facts.plugins.activeAtRuntime} 个） | \`packages/core/src/manifest.ts\` + 运行时 \`ctx.plugins.list()\` |`,
  `| 默认清理任务 | ${facts.tasks} 个 | 运行时 \`ctx.cleaner.list()\`（全部内置插件加载后） |`,
  `| RPC 方法 | ${facts.rpcMethods} 个 | \`packages/shared/src/rpc.ts\` 的 \`ApiMap\` |`,
  `| 测试文件 | ${facts.tests.files} 个 | \`tests/*.test.ts\` |`,
  `| 测试用例 | ${facts.tests.cases} 个 | \`pnpm exec vitest list --json\` |`,
  `| 规则库 | ${facts.rules.totalCategories} 类 / ${facts.rules.totalRules} 条（catalog ${facts.rules.catalogCategories} 类/${facts.rules.catalogRules} 条 + extra ${facts.rules.extraCategories} 类/${facts.rules.extraRules} 条） | \`packages/plugins/rule-pack/rules/*.json\` |`,
  `| 性能快照 | ${facts.benchmark.snapshotDate} · ${facts.benchmark.environment} | [benchmark.md](benchmark.md)（\`pnpm bench\` 生成） |`,
  '',
  '## 口径说明',
  '',
  '- 测试用例数来自运行中的 Vitest 收集结果，包含循环/动态生成的用例；静态 `it(` 计数通常会少几条，不能作为论文数字。',
  '- `docs/verification/*`、`docs/release-notes-*`、`docs/defect-log.md` 是历史快照，保留当时版本的测试数量，不代表当前仓库口径。',
  '- 论文中引用性能数据时，必须同时给出 [benchmark.md](benchmark.md) 的快照日期与运行环境；重新跑 `pnpm bench` 会覆盖该文件并生成 `docs/benchmark.json`。',
  '',
].join('\n')

const factsText = JSON.stringify(facts, null, 2) + '\n'

const ARTIFACT_FACTS = 'docs/project-facts.json'
const ARTIFACT_BASELINE = 'packages/shared/src/project-baseline.generated.json'
const ARTIFACT_MARKDOWN = 'docs/project-facts.md'
const MAX_MARKDOWN_DIFF_LINES = 10

// 以下比较逻辑只依赖 JSON.parse 后的结构与文本行，不引第三方 diff 依赖；
// 生成时间/commit 属于每次运行都会变化的元数据，不参与 facts 对比。
function formatValue(value: unknown): string {
  if (value === undefined) return '(缺失)'
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? String(value)
  if (Array.isArray(value)) return `数组(${value.length} 项)`
  return `对象(${Object.keys(value).length} 个字段)`
}

function diffJson(committed: unknown, computed: unknown, field: string, diffs: string[]): void {
  if (Object.is(committed, computed)) return
  if (Array.isArray(committed) && Array.isArray(computed)) {
    const length = Math.max(committed.length, computed.length)
    for (let index = 0; index < length; index++) {
      diffJson(committed[index], computed[index], `${field}[${index}]`, diffs)
    }
    return
  }
  const committedIsRecord = committed !== null && typeof committed === 'object' && !Array.isArray(committed)
  const computedIsRecord = computed !== null && typeof computed === 'object' && !Array.isArray(computed)
  if (!committedIsRecord || !computedIsRecord) {
    diffs.push(`${field ? `字段 ${field} ` : ''}不一致：已提交 ${formatValue(committed)}，当前计算 ${formatValue(computed)}`)
    return
  }
  const committedRecord = committed as Record<string, unknown>
  const computedRecord = computed as Record<string, unknown>
  const keys = [...new Set([...Object.keys(committedRecord), ...Object.keys(computedRecord)])].sort()
  for (const key of keys) {
    diffJson(committedRecord[key], computedRecord[key], field ? `${field}.${key}` : key, diffs)
  }
}

function withoutTopLevelKeys(value: unknown, keys: string[]): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  const copy = { ...(value as Record<string, unknown>) }
  for (const key of keys) delete copy[key]
  return copy
}

function checkJsonArtifact(relative: string, computed: unknown, ignoreKeys: string[] = []): string[] {
  const absolute = path.join(root, relative)
  if (!existsSync(absolute)) return [`${relative}: 文件不存在，请运行 pnpm facts 生成`]
  let committed: unknown
  try {
    committed = JSON.parse(readFileSync(absolute, 'utf8'))
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return [`${relative}: 无法解析为合法 JSON（${reason}），请运行 pnpm facts 重新生成`]
  }
  const diffs: string[] = []
  diffJson(withoutTopLevelKeys(committed, ignoreKeys), withoutTopLevelKeys(computed, ignoreKeys), '', diffs)
  return diffs.map((diff) => `${relative}: ${diff}`)
}

function markdownLines(content: string): Array<{ line: number; text: string }> {
  return content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((text, index) => ({ line: index + 1, text }))
    .filter((entry) => !entry.text.startsWith('> 生成时间：'))
}

function diffMarkdown(committed: string, computed: string): string[] {
  const left = markdownLines(committed)
  const right = markdownLines(computed)
  const diffs: string[] = []
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index++) {
    const committedLine = left[index]
    const computedLine = right[index]
    if ((committedLine?.text ?? '') === (computedLine?.text ?? '')) continue
    if (diffs.length >= MAX_MARKDOWN_DIFF_LINES) {
      diffs.push(`其余 ${length - index} 行差异已省略`)
      break
    }
    const lineNumber = computedLine?.line ?? committedLine?.line ?? index + 1
    diffs.push(
      `第 ${lineNumber} 行不一致：已提交 ${committedLine ? JSON.stringify(committedLine.text) : '(缺失)'}，当前计算 ${computedLine ? JSON.stringify(computedLine.text) : '(缺失)'}`,
    )
  }
  return diffs
}

function checkMarkdownArtifact(relative: string, computed: string): string[] {
  const absolute = path.join(root, relative)
  if (!existsSync(absolute)) return [`${relative}: 文件不存在，请运行 pnpm facts 生成`]
  let committed: string
  try {
    committed = readFileSync(absolute, 'utf8')
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return [`${relative}: 读取失败（${reason}），请运行 pnpm facts 重新生成`]
  }
  return diffMarkdown(committed, computed).map((diff) => `${relative}: ${diff}`)
}

if (checkOnly) {
  // 只读模式：不写任何生成物，只把计算值与已提交文件逐项比较。
  const diffs = [
    ...checkJsonArtifact(ARTIFACT_FACTS, facts, ['generatedAt', 'commit']),
    ...checkJsonArtifact(ARTIFACT_BASELINE, projectBaseline),
    ...checkMarkdownArtifact(ARTIFACT_MARKDOWN, markdown),
  ]
  if (diffs.length > 0) {
    console.error('facts:check 失败：已提交的生成物与当前源码不一致，请运行 `pnpm facts` 重新生成：')
    for (const diff of diffs) console.error(`  - ${diff}`)
    process.exitCode = 1
  } else {
    console.log(`facts:check 通过：${ARTIFACT_FACTS}、${ARTIFACT_BASELINE}、${ARTIFACT_MARKDOWN} 与当前源码一致（${facts.plugins.total} 插件 / ${facts.tasks} 任务 / ${facts.rpcMethods} RPC / ${facts.tests.files} 文件 / ${facts.tests.cases} 用例 / ${facts.rules.totalRules} 规则）`)
  }
} else {
  writeFileSync(path.join(root, ARTIFACT_BASELINE), baselineText, 'utf8')
  writeFileSync(path.join(root, ARTIFACT_FACTS), factsText, 'utf8')
  writeFileSync(path.join(root, ARTIFACT_MARKDOWN), markdown, 'utf8')
  console.log(`facts: ${facts.plugins.total} plugins, ${facts.tasks} tasks, ${facts.rpcMethods} RPC, ${facts.tests.files} files / ${facts.tests.cases} cases, ${facts.rules.totalRules} rules`)
}
