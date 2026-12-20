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
  nativeRuntime: 'os-sandbox-external'
  runtimeGuard: {
    scope: 'legacy-worker'
    enforced: string[]
    osSandbox: boolean
  }
  nativeWorker: {
    transport: 'os-sandbox'
    fallbackTransport: 'worker_threads'
    externalKinds: string[]
    inProcessKinds: string[]
    builtinInProcess: boolean
    rpcFacade: boolean
    hostSoleDeleter: boolean
    /** v0.29.0：Windows 外部 v2 写/删 + Job 边界；参照 DSH 增加 FILE_DELETE_CHILD 删除拒绝与挂起创建后入 Job；读/网络/子进程未隔离，不是完整 OS 沙箱。 */
    osSandbox: {
      production: boolean
      scope: 'external-v2'
      enforced: string[]
      notEnforced: string[]
      defaultMode: 'auto'
      requiredMode: 'required'
      disableMode: 'off'
    }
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

/**
 * v0.29.0：运行时边界的单一来源摘要（供 AI 提示词/工坊上下文/文档引用，避免手写旧口径）。
 * 必须如实包含残余边界：os-sandbox 只隔离写/删 + Job；读/网络/Node 子进程未隔离；不是完整 OS 沙箱。
 */
export function formatRuntimeBoundarySummary(): string {
  const c = PROJECT_BASELINE.capabilities
  return [
    '外部 v2 cleaner/widget/active 在 Windows 默认使用 os-sandbox（独立受限子进程：WRITE_RESTRICTED 受限令牌 + Low IL + 每插件能力 SID ACL 只允许写/删自己的沙箱工作目录；参照 DSH 增加 world FILE_DELETE_CHILD 环境性删除拒绝、先挂起创建后入 Job；Job Object kill-on-close/内存上限）',
    '读、网络、Node 子进程未隔离：不是完整 OS 沙箱，也不是签名/来源信任的替代',
    'helper 不可用或 CORDCLEAN_OS_SANDBOX=off 时回退 worker_threads（非 OS 沙箱）；CORDCLEAN_OS_SANDBOX=required 时 fail-closed',
    '12 个可信内置 worker（A4+B4+C4）仍在 worker_threads 中运行（非 OS 沙箱）',
    'desktop/integration 与旧式单文件 native 插件仍在宿主进程内',
    '宿主始终是唯一删除入口；静态契约、testkit 与运行时测试不等于安全认证',
  ].join('；') + '。'
}
