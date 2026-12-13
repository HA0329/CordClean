/**
 * 第48轮 SDK 公共 API 白名单。
 *
 * 原则：TypeScript 的 `export` 不等于公共 SDK。只有这里显式登记的符号
 * 才允许进入生成物；未登记的导出类型、内部执行器、原生绑定结构不会公开。
 *
 * 每个条目必须给出主题、风险级别和生成范围。新增公共 API 时先改这里，
 * 再运行 `pnpm sdk:generate`，由 `pnpm sdk:check` 防止漂移。
 */
import type { SdkRiskLevel, SdkTopic } from '../../packages/shared/src/sdk-context.ts'

export interface SdkWhitelistEntry {
  /** 相对仓库根目录的 POSIX 路径。 */
  file: string
  symbol: string
  topic: SdkTopic
  risk: SdkRiskLevel
  /** 生成知识时的简短主题说明；详细语义放人工安全文件。 */
  summary?: string
  /** 只用于 UI/文档展示的生成范围。 */
  scopes?: string[]
}

/**
 * 48.2 首批试点：三个扫描共享接口。
 * 48.7 会在此基础上追加 CleanItem、TaskDefinition、PluginManifest、ApiMap、UI 契约。
 */
export const SDK_WHITELIST: readonly SdkWhitelistEntry[] = [
  {
    file: 'packages/shared/src/task.ts',
    symbol: 'TaskScanContext',
    topic: 'scan',
    risk: 'high',
    summary: '清理任务扫描运行时上下文；插件用它上报候选、错误与根目录覆盖状态。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'ScanCoverage',
    topic: 'scan',
    risk: 'high',
    summary: '扫描覆盖证据：声明根、扫描根、不可访问/排除/不支持/未完成根及样本。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'ScanCompleteness',
    topic: 'scan',
    risk: 'high',
    summary: '内核交叉核验后的扫描完整性结论；complete 不是删除授权。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanItem',
    topic: 'clean-item',
    risk: 'high',
    summary: '扫描得到的可清理项契约；存在 CleanItem 不代表拥有删除授权。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/task.ts',
    symbol: 'TaskDefinition',
    topic: 'task',
    risk: 'high',
    summary: '插件向内核注册的清理任务定义；任务声明不等于执行或被安装授权。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/task.ts',
    symbol: 'TaskDescriptor',
    topic: 'task',
    risk: 'medium',
    summary: '任务的可序列化展示元数据。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/plugin-manifest.ts',
    symbol: 'PluginManifest',
    topic: 'manifest',
    risk: 'high',
    summary: 'v2 插件包清单；权限、入口和能力变化必须进入基线差异比较。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-manifest.ts',
    symbol: 'PluginPermissions',
    topic: 'manifest',
    risk: 'high',
    summary: '插件声明的宿主服务、文件根、网络和子进程权限。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-api.ts',
    symbol: 'PluginUiContributions',
    topic: 'ui',
    risk: 'medium',
    summary: '插件声明式 UI 贡献：卡片、页面、状态项和命令。',
    scopes: ['ui'],
  },
  {
    file: 'packages/shared/src/rpc.ts',
    symbol: 'ApiMap',
    topic: 'rpc',
    risk: 'high',
    summary: '宿主与界面/插件之间的 JSON-RPC 契约；只提取方法名、参数和返回类型。',
    scopes: ['rpc'],
  },
]

/**
 * 执行契约只进基线比较，不进入公开 SDK 知识。
 * 这些符号的任何签名变化都属于安全边界变化，必须人工审核。
 */
export const SDK_EXECUTION_CONTRACTS: ReadonlyArray<{ name: string; file: string; symbol: string; risk: SdkRiskLevel }> = [
  { name: 'CleanerLike', file: 'packages/shared/src/services.ts', symbol: 'CleanerLike', risk: 'high' },
  { name: 'ExecutorLike', file: 'packages/shared/src/services.ts', symbol: 'ExecutorLike', risk: 'high' },
  { name: 'CompensateLike', file: 'packages/shared/src/services.ts', symbol: 'CompensateLike', risk: 'high' },
  { name: 'PathPolicyLike', file: 'packages/shared/src/task.ts', symbol: 'PathPolicyLike', risk: 'high' },
]
