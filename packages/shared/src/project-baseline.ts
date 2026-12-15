/**
 * v0.17.0：自动派生的项目基线（单一事实来源 = docs/project-facts.json）。
 *
 * `project-baseline.generated.json` 由 `pnpm facts`（scripts/collect-facts.ts）生成；
 * 请勿手改。AI 提示词与工坊工程上下文从这里读取版本、计数、能力开关与提示词契约版本，
 * 避免手写版本/测试数/规则数随迭代过期。docs:check 会校验本文件与 facts/package.json/源码一致。
 */
import baselineJson from './project-baseline.generated.json' with { type: 'json' }

export interface ProjectBaselineFacts {
  plugins: number
  defaultEnabledPlugins: number
  activePlugins: number
  tasks: number
  rpcMethods: number
  ruleCategories: number
  rules: number
  testFiles: number
  testCases: number
}

export interface ProjectBaselineCapabilities {
  pluginApiVersion: number
  ruleSchemaVersion: number
  nativeRuntime: 'worker-first-external'
  runtimeGuard: {
    scope: 'legacy-worker'
    enforced: string[]
    osSandbox: boolean
  }
  nativeWorker: {
    transport: 'worker_threads'
    externalKinds: string[]
    inProcessKinds: string[]
    builtinInProcess: boolean
    rpcFacade: boolean
    hostSoleDeleter: boolean
    osSandbox: boolean
  }
  staticContract: { coversAllServerScripts: boolean; isSandbox: boolean }
  testkit: { command: string; executesPluginCode: boolean; installsDependencies: boolean; isSandbox: boolean }
  incrementalWalkIndex: { scope: 'rule-pack'; persistent: boolean; maxDirectories: number }
  shellSelfHosted: boolean
  clientNavMetadata: boolean
  signatureMarket: boolean
}

export interface ProjectBaseline {
  schemaVersion: number
  asOf: string
  version: string
  generatedBy: string
  source: string
  facts: ProjectBaselineFacts
  promptContracts: {
    aiAdvisor: number
    workshopContextSchema: number
  }
  capabilities: ProjectBaselineCapabilities
}

const parsed = baselineJson as unknown as ProjectBaseline

/** 冻结的运行时基线对象（来自 pnpm facts 生成物）。 */
export const PROJECT_BASELINE: Readonly<ProjectBaseline> = Object.freeze(parsed)

/** 当前基线标签，例如 v0.17.0；用于提示词与工坊上下文。 */
export const PROJECT_BASELINE_AS_OF = PROJECT_BASELINE.asOf

/** 一行可拼入提示词的事实摘要（不含 generatedAt/commit，避免易变噪音）。 */
export function formatProjectBaselineSummary(): string {
  const f = PROJECT_BASELINE.facts
  const c = PROJECT_BASELINE.capabilities
  return [
    `项目基线 ${PROJECT_BASELINE.asOf}（自动派生自 ${PROJECT_BASELINE.source}）`,
    `${f.plugins} 个内置插件（默认启用 ${f.defaultEnabledPlugins} 个，运行时 active ${f.activePlugins} 个）`,
    `${f.tasks} 个默认清理任务、${f.rpcMethods} 个 RPC 方法`,
    `${f.ruleCategories} 类 / ${f.rules} 条规则（规则 schema v${c.ruleSchemaVersion}）`,
    `${f.testFiles} 个测试文件 / ${f.testCases} 个自动化用例（以当前 docs/project-facts.md 为准）`,
  ].join('；')
}
