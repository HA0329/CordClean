/**
 * 第48轮：SDK 事实、项目基线与工程上下文完整性契约。
 *
 * 本文件是纯类型 + 纯函数，不读取文件、不调用 AI。
 * 生成器负责把源码事实写入 `sdk-generated.ts`；人工安全语义放在
 * `sdk-manual-safety.ts`，两者分开版本化，不能互相覆盖。
 */

export const SDK_CONTEXT_SCHEMA_VERSION = 1
export const SDK_CONTEXT_RULES_VERSION = 'round48.4'

export type SdkTopic =
  | 'scan'
  | 'clean-item'
  | 'task'
  | 'manifest'
  | 'rpc'
  | 'ui'
  | 'execution'
  | 'filesystem'
  | 'executor'
  | 'compensation'
  | 'quarantine'
  | 'plugin-lifecycle'
  | 'plugin-install'
  | 'events'
  | 'errors'
  | 'windows-native'
  | 'ai-workshop'
export type SdkRiskLevel = 'low' | 'medium' | 'high'

/** 由 TypeChecker 从源码提取的字段事实；语义解释不在此处自动推断。 */
export interface SdkFieldFact {
  name: string
  /** TypeChecker 渲染的类型文本，作为生成时的稳定事实。 */
  type: string
  optional: boolean
  readonly: boolean
  description?: string
}

/** 一个公开 SDK 符号的知识分块。所有字段都来自可追溯源码。 */
export interface SdkKnowledgeChunk {
  id: string
  topic: SdkTopic
  symbol: string
  sourcePath: string
  sourceHash: string
  sdkVersion: string
  schemaVersion: number
  title: string
  summary: string
  fields: SdkFieldFact[]
  relatedSymbols: string[]
  risk: SdkRiskLevel
}

export interface SdkBaselineType {
  symbol: string
  sourcePath: string
  sourceHash: string
  signatureHash: string
  topic: SdkTopic
  risk: SdkRiskLevel
}

export interface SdkRpcMethod {
  name: string
  sourcePath: string
  sourceHash: string
  paramsSignature: string
  resultSignature: string
  risk: SdkRiskLevel
}

export interface SdkManifestContract {
  field: string
  sourcePath: string
  sourceHash: string
  required: boolean
  risk: SdkRiskLevel
}

export interface SdkPermissionContract {
  name: string
  sourcePath: string
  sourceHash: string
  effect: string
  risk: SdkRiskLevel
}

export interface SdkExecutionContract {
  name: string
  sourcePath: string
  sourceHash: string
  signature: string
  risk: SdkRiskLevel
}

/** 可比较、可存档的项目基线。版本、哈希和结构摘要都不能只依赖 semver。 */
export interface SdkBaseline {
  schemaVersion: number
  projectVersion: string
  sdkVersion: string
  typescriptVersion: string
  generatorVersion: string
  knowledgeHash: string
  types: SdkBaselineType[]
  rpcMethods: SdkRpcMethod[]
  manifest: SdkManifestContract[]
  permissions: SdkPermissionContract[]
  executionContracts: SdkExecutionContract[]
}

/** 工坊运行时消费的生成事实。 */
export interface SdkBundle {
  schemaVersion: number
  sdkVersion: string
  baseline: SdkBaseline
  knowledge: SdkKnowledgeChunk[]
}

/**
 * 人工维护的安全语义。它不是生成物：
 * - 可引用生成符号，但不能被生成器覆盖；
 * - 每个规则都带 requiredTopics / requiredSymbols，检查器只验证引用是否存在；
 * - 示例、反例、风险解释由人维护。
 */
export interface SdkManualRule {
  id: string
  title: string
  severity: 'blocking' | 'warning'
  text: string
  requiredTopics?: SdkTopic[]
  requiredSymbols?: string[]
}

export interface SdkManualSafety {
  schemaVersion: number
  version: string
  updatedAt: string
  rules: SdkManualRule[]
  /** 各生成范围至少需要哪些主题；缺失即为 insufficient。 */
  scopeRequirements: Partial<Record<string, SdkTopic[]>>
  /** 各生成范围至少需要哪些符号。 */
  scopeSymbols: Partial<Record<string, string[]>>
}

export type SdkContextStatus = 'complete' | 'partial' | 'stale' | 'conflict' | 'insufficient'

export type SdkContextIssueCategory =
  | 'bundle'
  | 'project'
  | 'source'
  | 'knowledge'
  | 'manual-safety'
  | 'api'
  | 'rpc'
  | 'permission'
  | 'execution'
  | 'scope'

export interface SdkContextIssue {
  id: string
  category: SdkContextIssueCategory
  severity: 'blocking' | 'warning'
  message: string
  evidence?: string
}

export interface SdkContextCheckInput {
  requirement: string
  /** 'auto' 时按需求关键词推断；未知/无关键词按 integration 处理。 */
  kind?: 'auto' | 'cleaner' | 'widget' | 'active' | 'desktop' | 'integration'
  /** 显式生成范围，例如 ui-only、settings-page、cleanup-execution。 */
  scopes?: string[]
}

export interface SdkContextCheckOptions {
  /** 当前源码文件的实际哈希；用于发现“知识没变但源码变了”。 */
  observedSourceHashes?: Record<string, string>
  /** 当前项目版本；用于发现项目基线过期。 */
  observedProjectVersion?: string
  /** 当前人工安全文件的版本/哈希；用于发现人工规则与生成事实错配。 */
  observedManualSafetyVersion?: string
}

export interface SdkContextCheckReport {
  status: SdkContextStatus
  projectVersion: string
  sdkVersion: string
  schemaVersion: number
  rulesVersion: string
  checkedAt: number
  requiredTopics: SdkTopic[]
  requiredScope: string[]
  missing: string[]
  conflicts: string[]
  staleItems: string[]
  restrictedScope: string[]
  blockedCapabilities: string[]
  issues: SdkContextIssue[]
  /** complete 或受限 partial 才允许进入计划生成。 */
  canGenerate: boolean
}

const KIND_SCOPE: Record<string, string[]> = {
  cleaner: ['cleanup-execution'],
  widget: ['ui'],
  active: ['active-plugin'],
  desktop: ['desktop-ui'],
  integration: ['integration'],
}

/** 需求关键词只用来识别任务类型，不能用来判断接口是否存在。 */
export function inferWorkshopKind(requirement: string, explicit?: SdkContextCheckInput['kind']): string {
  if (explicit && explicit !== 'auto') return explicit
  const text = String(requirement ?? '')
  if (/清理|删除|扫描|缓存|临时文件|注册表|启动项|浏览器|回收站|大文件|重复文件/.test(text)) return 'cleaner'
  if (/界面|页面|卡片|组件|UI|仪表盘|设置页/.test(text)) return 'widget'
  if (/悬浮窗|托盘|桌面/.test(text)) return 'desktop'
  if (/定时|后台|轮询|watch|监听/.test(text)) return 'active'
  return 'integration'
}

function normalizedIssues(issues: SdkContextIssue[]): SdkContextIssue[] {
  const seen = new Set<string>()
  return issues.filter((issue) => {
    if (seen.has(issue.id)) return false
    seen.add(issue.id)
    return true
  })
}

/**
 * 五态检查器：输入只来自源码事实、基线和人工安全规则。
 * 任何安全契约缺失/冲突都 fail-closed，AI 无权把结果改成 complete。
 */
export function checkSdkContext(
  input: SdkContextCheckInput,
  bundle: SdkBundle,
  manual: SdkManualSafety,
  options: SdkContextCheckOptions = {},
): SdkContextCheckReport {
  const issues: SdkContextIssue[] = []
  const kind = inferWorkshopKind(input.requirement, input.kind)
  const requiredScope = [...new Set([...(KIND_SCOPE[kind] ?? []), ...(input.scopes ?? [])])]
  const requiredTopics = new Set<SdkTopic>()
  // 生成范围名与人工知识范围名允许有一个稳定别名：cleanup-execution 代表清理执行，
  // 人工规则按 cleanup 组织；不能因为命名不同就让关键上下文“看起来齐全”。
  const scopeAliases: Record<string, string> = { 'cleanup-execution': 'cleanup' }
  const scopeKeys = ['default', kind, ...requiredScope, ...requiredScope.map((scope) => scopeAliases[scope]).filter((scope): scope is string => Boolean(scope))]
  for (const scope of scopeKeys) {
    for (const topic of manual.scopeRequirements[scope] ?? []) requiredTopics.add(topic)
  }
  const requiredSymbols = new Set<string>()
  for (const scope of scopeKeys) {
    for (const symbol of manual.scopeSymbols[scope] ?? []) requiredSymbols.add(symbol)
  }

  // 1. Bundle 结构 / 规则版本：结构不可信时不能继续。
  if (bundle.schemaVersion !== SDK_CONTEXT_SCHEMA_VERSION) {
    issues.push({
      id: 'bundle-schema-mismatch', category: 'bundle', severity: 'blocking',
      message: `SDK bundle schemaVersion=${bundle.schemaVersion}，检查器要求 ${SDK_CONTEXT_SCHEMA_VERSION}`,
    })
  }
  if (bundle.baseline.schemaVersion !== SDK_CONTEXT_SCHEMA_VERSION) {
    issues.push({
      id: 'baseline-schema-mismatch', category: 'bundle', severity: 'blocking',
      message: `项目基线 schemaVersion=${bundle.baseline.schemaVersion}，检查器要求 ${SDK_CONTEXT_SCHEMA_VERSION}`,
    })
  }
  if (manual.schemaVersion !== 1) {
    issues.push({ id: 'manual-schema-mismatch', category: 'manual-safety', severity: 'blocking', message: '人工安全语义 schemaVersion 不受支持' })
  }
  const knowledgeIds = new Set<string>()
  for (const chunk of bundle.knowledge) {
    if (knowledgeIds.has(chunk.id)) {
      issues.push({ id: `duplicate-knowledge-${chunk.id}`, category: 'knowledge', severity: 'blocking', message: `知识分块 ID 重复：${chunk.id}` })
    }
    knowledgeIds.add(chunk.id)
  }

  // 2. 项目版本 / 源码哈希过期：知识不是“看起来对”就够了。
  const projectVersion = options.observedProjectVersion ?? bundle.baseline.projectVersion
  if (projectVersion !== bundle.baseline.projectVersion) {
    issues.push({
      id: 'project-version-stale', category: 'project', severity: 'blocking',
      message: `项目版本 ${projectVersion} 与 SDK 基线 ${bundle.baseline.projectVersion} 不一致，需要重新生成 SDK`,
    })
  }
  const observed = options.observedSourceHashes
  if (observed) {
    for (const entry of bundle.baseline.types) {
      const actual = observed[entry.sourcePath]
      if (actual && actual !== entry.sourceHash) {
        issues.push({
          id: `source-stale-${entry.symbol}`, category: 'source', severity: 'blocking',
          message: `${entry.sourcePath} 内容已变化（${entry.symbol}），当前 SDK 知识过期`,
          evidence: `baseline=${entry.sourceHash.slice(0, 16)} actual=${actual.slice(0, 16)}`,
        })
      }
    }
  }
  if (options.observedManualSafetyVersion && options.observedManualSafetyVersion !== manual.version) {
    issues.push({ id: 'manual-version-mismatch', category: 'manual-safety', severity: 'blocking', message: '人工安全语义版本与当前检查器不一致' })
  }

  // 3. 必备主题 / 符号缺失：关键上下文不存在时不能生成。
  const availableTopics = new Set(bundle.knowledge.map((chunk) => chunk.topic))
  const availableSymbols = new Set(bundle.knowledge.map((chunk) => chunk.symbol))
  const missing: string[] = []
  for (const topic of [...requiredTopics].sort()) {
    if (!availableTopics.has(topic)) {
      missing.push(`topic:${topic}`)
      issues.push({ id: `missing-topic-${topic}`, category: 'knowledge', severity: 'blocking', message: `缺少生成范围所需的 SDK 主题：${topic}` })
    }
  }
  for (const symbol of [...requiredSymbols].sort()) {
    if (!availableSymbols.has(symbol)) {
      missing.push(`symbol:${symbol}`)
      issues.push({ id: `missing-symbol-${symbol}`, category: 'api', severity: 'blocking', message: `缺少生成范围所需的公开符号：${symbol}` })
    }
  }

  // 4. 人工安全规则引用必须能在生成事实中找到；找不到是源码与人工知识冲突。
  const conflicts: string[] = []
  for (const rule of manual.rules) {
    if (rule.severity !== 'blocking') continue
    // 必备主题/符号已经由 insufficient 分支记录；人工规则引用它们缺失时
    // 不重复升级为 conflict，否则“缺关键 API”永远会被误判成安全冲突。
    if (rule.requiredTopics?.some((topic) => !availableTopics.has(topic) && !requiredTopics.has(topic))) {
      conflicts.push(rule.id)
      issues.push({ id: `manual-topic-conflict-${rule.id}`, category: 'manual-safety', severity: 'blocking', message: `人工安全规则 ${rule.id} 引用了不存在的 SDK 主题`, evidence: rule.title })
    }
    for (const symbol of rule.requiredSymbols ?? []) {
      if (!availableSymbols.has(symbol) && !requiredSymbols.has(symbol)) {
        conflicts.push(rule.id)
        issues.push({ id: `manual-symbol-conflict-${rule.id}`, category: 'manual-safety', severity: 'blocking', message: `人工安全规则 ${rule.id} 引用了不存在的源码符号 ${symbol}` })
      }
    }
  }

  // 5. 非关键 UI 示例缺失只降低为 partial；不能因此放行清理执行。
  const restrictedScope: string[] = []
  if (kind === 'widget' && !availableTopics.has('ui')) {
    restrictedScope.push('ui-knowledge-missing')
    issues.push({
      id: 'partial-ui-knowledge', category: 'scope', severity: 'warning',
      message: 'UI 主题知识缺失：仅允许生成受限的声明式 UI，不允许自定义页面/桌面能力',
    })
  }
  if (kind === 'cleaner' && !requiredTopics.has('scan')) {
    requiredTopics.add('scan')
  }

  const blockingIssues = issues.filter((issue) => issue.severity === 'blocking')
  const staleIssues = blockingIssues.filter((issue) => issue.category === 'source' || issue.category === 'project' || issue.category === 'knowledge' || issue.category === 'bundle')
  const conflictIssues = blockingIssues.filter((issue) => issue.category === 'manual-safety' || issue.category === 'bundle')
  const insufficientIssues = blockingIssues.filter((issue) => issue.category === 'api' || issue.category === 'rpc' || issue.category === 'permission' || issue.category === 'execution' || issue.category === 'knowledge')

  let status: SdkContextStatus = 'complete'
  if (conflictIssues.length) status = 'conflict'
  else if (insufficientIssues.length) status = 'insufficient'
  else if (staleIssues.length) status = 'stale'
  else if (issues.some((issue) => issue.severity === 'warning')) status = 'partial'

  const blockedCapabilities: string[] = []
  if (kind === 'cleaner' && status !== 'complete') blockedCapabilities.push('cleanup-execution')
  if (status === 'conflict' || status === 'stale' || status === 'insufficient') blockedCapabilities.push('code-generation')

  return {
    status,
    projectVersion,
    sdkVersion: bundle.sdkVersion,
    schemaVersion: SDK_CONTEXT_SCHEMA_VERSION,
    rulesVersion: manual.version,
    checkedAt: Date.now(),
    requiredTopics: [...requiredTopics].sort(),
    requiredScope,
    missing: missing.sort(),
    conflicts: [...new Set(conflicts)].sort(),
    staleItems: [...new Set(staleIssues.map((issue) => issue.id))].sort(),
    restrictedScope: [...new Set(restrictedScope)].sort(),
    blockedCapabilities: [...new Set(blockedCapabilities)].sort(),
    issues: normalizedIssues(issues),
    canGenerate: status === 'complete' || (status === 'partial' && !(kind === 'cleaner' && restrictedScope.length > 0)),
  }
}

export type SdkBaselineChangeType = 'added' | 'removed' | 'signature-changed' | 'source-changed' | 'knowledge-stale'

export interface SdkBaselineDiffItem {
  domain: 'types' | 'rpc' | 'manifest' | 'permissions' | 'execution' | 'knowledge'
  symbol: string
  changeType: SdkBaselineChangeType
  riskLevel: SdkRiskLevel
  requiresHumanReview: boolean
  oldHash?: string
  newHash?: string
  affectedKnowledge: string[]
  evidence: string
}

export interface SdkBaselineDiff {
  fromVersion: string
  toVersion: string
  items: SdkBaselineDiffItem[]
  summary: { low: number; medium: number; high: number; humanReview: number }
}

const SEVERITY_TO_RISK: Record<string, SdkRiskLevel> = { low: 'low', medium: 'medium', high: 'high' }

function maxRisk(a: SdkRiskLevel, b: SdkRiskLevel): SdkRiskLevel {
  const rank = { low: 0, medium: 1, high: 2 }
  return rank[a] >= rank[b] ? a : b
}

function diffEntries(
  domain: SdkBaselineDiffItem['domain'],
  oldEntries: Array<{ name: string; hash: string; risk: SdkRiskLevel }>,
  newEntries: Array<{ name: string; hash: string; risk: SdkRiskLevel }>,
  knowledgeFor: (name: string) => string[],
  addedRisk: (entry: { name: string; hash: string; risk: SdkRiskLevel }) => SdkRiskLevel = () => 'low',
): SdkBaselineDiffItem[] {
  const oldMap = new Map(oldEntries.map((item) => [item.name, item]))
  const newMap = new Map(newEntries.map((item) => [item.name, item]))
  const out: SdkBaselineDiffItem[] = []
  for (const [name, oldEntry] of oldMap) {
    const next = newMap.get(name)
    if (!next) {
      out.push({ domain, symbol: name, changeType: 'removed', riskLevel: 'high', requiresHumanReview: true, oldHash: oldEntry.hash, affectedKnowledge: knowledgeFor(name), evidence: `${domain} 删除：${name}` })
      continue
    }
    if (next.hash !== oldEntry.hash) {
      const risk = maxRisk(oldEntry.risk, next.risk)
      out.push({
        domain, symbol: name, changeType: 'signature-changed', riskLevel: risk,
        requiresHumanReview: risk === 'high', oldHash: oldEntry.hash, newHash: next.hash,
        affectedKnowledge: knowledgeFor(name), evidence: `${domain} 签名/契约变化：${name}`,
      })
    }
  }
  for (const [name, next] of newMap) {
    if (!oldMap.has(name)) {
      const risk = addedRisk(next)
      out.push({ domain, symbol: name, changeType: 'added', riskLevel: risk, requiresHumanReview: risk === 'high', newHash: next.hash, affectedKnowledge: knowledgeFor(name), evidence: `${domain} 新增：${name}` })
    }
  }
  return out
}

/** 六类变化的结构化比较器；只负责判断风险，不自动批准高风险变更。 */
export function compareSdkBaselines(oldBaseline: SdkBaseline, newBaseline: SdkBaseline): SdkBaselineDiff {
  const items: SdkBaselineDiffItem[] = [
    ...diffEntries(
      'types',
      oldBaseline.types.map((item) => ({ name: item.symbol, hash: item.signatureHash, risk: item.risk })),
      newBaseline.types.map((item) => ({ name: item.symbol, hash: item.signatureHash, risk: item.risk })),
      (name) => [`type:${name}`],
      () => 'low',
    ),
    ...diffEntries(
      'rpc',
      oldBaseline.rpcMethods.map((item) => ({ name: item.name, hash: `${item.paramsSignature}|${item.resultSignature}`, risk: item.risk })),
      newBaseline.rpcMethods.map((item) => ({ name: item.name, hash: `${item.paramsSignature}|${item.resultSignature}`, risk: item.risk })),
      (name) => [`rpc:${name}`],
      (entry) => (entry.risk === 'high' ? 'medium' : 'low'),
    ),
    ...diffEntries(
      'manifest',
      oldBaseline.manifest.map((item) => ({ name: item.field, hash: `${item.required}|${item.sourceHash}`, risk: item.risk })),
      newBaseline.manifest.map((item) => ({ name: item.field, hash: `${item.required}|${item.sourceHash}`, risk: item.risk })),
      (name) => [`manifest:${name}`],
      () => 'medium',
    ),
    ...diffEntries(
      'permissions',
      oldBaseline.permissions.map((item) => ({ name: item.name, hash: `${item.effect}|${item.sourceHash}`, risk: item.risk })),
      newBaseline.permissions.map((item) => ({ name: item.name, hash: `${item.effect}|${item.sourceHash}`, risk: item.risk })),
      (name) => [`permission:${name}`],
      () => 'high',
    ),
    ...diffEntries(
      'execution',
      oldBaseline.executionContracts.map((item) => ({ name: item.name, hash: item.signature, risk: item.risk })),
      newBaseline.executionContracts.map((item) => ({ name: item.name, hash: item.signature, risk: item.risk })),
      (name) => [`execution:${name}`],
      () => 'high',
    ),
  ]
  // 源码改了但签名没变：不能当作“没有变化”，也不能夸大成破坏性变更。
  const newTypeMap = new Map(newBaseline.types.map((item) => [item.symbol, item]))
  for (const oldType of oldBaseline.types) {
    const next = newTypeMap.get(oldType.symbol)
    if (!next) continue
    if (oldType.signatureHash === next.signatureHash && oldType.sourceHash !== next.sourceHash) {
      items.push({
        domain: 'types', symbol: oldType.symbol, changeType: 'source-changed', riskLevel: 'medium',
        requiresHumanReview: false, oldHash: oldType.sourceHash, newHash: next.sourceHash,
        affectedKnowledge: [`type:${oldType.symbol}`], evidence: `${oldType.sourcePath} 源码变化但类型签名未变`,
      })
    }
  }
  if (oldBaseline.knowledgeHash !== newBaseline.knowledgeHash) {
    items.push({
      domain: 'knowledge', symbol: 'knowledge-index', changeType: 'knowledge-stale', riskLevel: 'medium',
      requiresHumanReview: false, oldHash: oldBaseline.knowledgeHash, newHash: newBaseline.knowledgeHash,
      affectedKnowledge: ['knowledge-index'], evidence: '知识索引哈希变化，需重新生成并检查引用',
    })
  }
  const summary = { low: 0, medium: 0, high: 0, humanReview: 0 }
  for (const item of items) {
    summary[SEVERITY_TO_RISK[item.riskLevel]]++
    if (item.requiresHumanReview) summary.humanReview++
  }
  return { fromVersion: oldBaseline.projectVersion, toVersion: newBaseline.projectVersion, items, summary }
}
