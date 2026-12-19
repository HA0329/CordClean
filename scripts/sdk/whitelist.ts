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
  // 49.3：文件系统安全、执行、恢复、插件生命周期与原生能力契约。
  {
    file: 'packages/shared/src/task.ts',
    symbol: 'PathPolicyCheck',
    topic: 'filesystem',
    risk: 'high',
    summary: '路径策略检查结果；protected/outside/reparse/name-denied 都不能被解释为允许删除。',
    scopes: ['filesystem'],
  },
  {
    file: 'packages/shared/src/task.ts',
    symbol: 'PathPolicyLike',
    topic: 'filesystem',
    risk: 'high',
    summary: '插件可见的只读路径策略接口；插件只能查询，不能自行授予清理辖区。',
    scopes: ['filesystem'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanItemDraft',
    topic: 'clean-item',
    risk: 'medium',
    summary: '插件扫描时上报的候选草稿；引擎补全 id/risk 等字段后才成为 CleanItem。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'ScanError',
    topic: 'scan',
    risk: 'medium',
    summary: '扫描错误记录；存在错误会阻止扫描被判定为完整。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'ScanRootStatus',
    topic: 'scan',
    risk: 'medium',
    summary: '扫描根目录状态；inaccessible/incomplete/unsupported 等缺口必须保留。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'ScanRootCoverage',
    topic: 'scan',
    risk: 'medium',
    summary: '根目录级覆盖证据，不能只凭插件自报的汇总字段判断完整。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'TaskScanResult',
    topic: 'scan',
    risk: 'medium',
    summary: '任务级扫描结果；status 和 errorCount 会与汇总报告交叉核验。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'ScanReport',
    topic: 'scan',
    risk: 'high',
    summary: '一次扫描的汇总报告；持久化/其他进程提供的旧报告必须 fail-closed 读取。',
    scopes: ['cleanup'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanItemChildResult',
    topic: 'executor',
    risk: 'high',
    summary: '目录逐子项执行审计；not-attempted/busy/unknown 等状态必须如实呈现。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanItemResult',
    topic: 'executor',
    risk: 'high',
    summary: '单个清理项结果；ok 必须对应真实删除/隔离，不能按意图虚报。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanMode',
    topic: 'executor',
    risk: 'medium',
    summary: '清理方式：回收站、隔离区或永久删除；影响可恢复性语义。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanReport',
    topic: 'executor',
    risk: 'high',
    summary: '一次清理的汇总报告；区分 freed/recycled/quarantined 字节，避免虚报释放量。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'CleanAuditItem',
    topic: 'compensation',
    risk: 'high',
    summary: '逐项清理审计；恢复/核对只能把审计当证据，不能当自动重放授权。',
    scopes: ['recovery'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'QuarantineRecord',
    topic: 'quarantine',
    risk: 'high',
    summary: '隔离区记录；storedName/originalPath 来自用户可写清单，恢复前必须校验。',
    scopes: ['quarantine'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'QuarantineSessionLike',
    topic: 'quarantine',
    risk: 'high',
    summary: '一次隔离会话；move 失败时原文件必须保留，失败不能静默吞掉。',
    scopes: ['quarantine'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'QuarantineLike',
    topic: 'quarantine',
    risk: 'high',
    summary: '隔离区能力接口；restore/purge 是恢复与清理入口，不是任意路径删除接口。',
    scopes: ['quarantine'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'CompensateLike',
    topic: 'compensation',
    risk: 'high',
    summary: '补偿链接口；issue/consume/recheck 构成删除授权与执行前复核链。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'ExecutorLike',
    topic: 'executor',
    risk: 'high',
    summary: '唯一删除执行器契约；执行票据、取消、内部维护删除都必须走这里。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'CleanOptions',
    topic: 'executor',
    risk: 'medium',
    summary: '清理请求选项；dryRun/cancel 与显式 items 会改变执行语义，不能被忽略。',
    scopes: ['execution'],
  },
  {
    file: 'packages/shared/src/index.ts',
    symbol: 'PluginInfo',
    topic: 'plugin-lifecycle',
    risk: 'medium',
    summary: '插件展示与状态摘要；suspended 等状态不能被误判为运行中。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'PluginRuntimeInfo',
    topic: 'plugin-lifecycle',
    risk: 'high',
    summary: '插件运行时信息与外部包权限/清单；敏感配置不应直接暴露给模型。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/services.ts',
    symbol: 'PluginManagerLike',
    topic: 'plugin-lifecycle',
    risk: 'high',
    summary: '插件启停/安装/卸载能力；任何安装升级都必须经过人工审批与宿主校验。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-manifest.ts',
    symbol: 'PluginPackageReview',
    topic: 'plugin-install',
    risk: 'medium',
    summary: 'v2 插件包只读审阅结果；有错误或权限变化时不得直接安装。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-manifest.ts',
    symbol: 'PluginPackageIssue',
    topic: 'plugin-install',
    risk: 'medium',
    summary: '插件包问题条目；安装/升级前必须保留并展示，不能因模型生成而忽略。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-manifest.ts',
    symbol: 'PluginManifestIssue',
    topic: 'plugin-install',
    risk: 'medium',
    summary: 'Manifest 校验问题；权限、入口、兼容性错误必须阻断安装。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-manifest.ts',
    symbol: 'PluginCompatibilityContext',
    topic: 'plugin-install',
    risk: 'medium',
    summary: '插件兼容检查上下文；宿主版本与 API 版本必须由宿主复核。',
    scopes: ['plugin'],
  },
  {
    file: 'packages/shared/src/plugin-api.ts',
    symbol: 'UiContributionApi',
    topic: 'ui',
    risk: 'medium',
    summary: '插件 UI 贡献注册接口；UI 不是权限边界，不能借此绕过宿主校验。',
    scopes: ['ui'],
  },
  {
    file: 'packages/shared/src/plugin-api.ts',
    symbol: 'PluginUiEvent',
    topic: 'events',
    risk: 'low',
    summary: '插件 UI 事件载荷；外部事件数据不可信，必须校验。',
    scopes: ['ui'],
  },
  {
    file: 'packages/shared/src/plugin-api.ts',
    symbol: 'PluginNotifyEvent',
    topic: 'events',
    risk: 'low',
    summary: '插件通知载荷；展示用数据，不能作为权限或路径授权。',
    scopes: ['ui'],
  },
  {
    file: 'packages/shared/src/rpc.ts',
    symbol: 'RpcFailure',
    topic: 'errors',
    risk: 'medium',
    summary: 'JSON-RPC 失败响应；错误码/消息不能替代宿主授权判断。',
    scopes: ['rpc'],
  },
  {
    file: 'packages/shared/src/rpc.ts',
    symbol: 'RpcError',
    topic: 'errors',
    risk: 'medium',
    summary: 'RPC 错误类型；调用方应按错误码处理，不得把失败当成功继续删除。',
    scopes: ['rpc'],
  },
  {
    file: 'packages/shared/src/rpc.ts',
    symbol: 'RPC_ERRORS',
    topic: 'errors',
    risk: 'medium',
    summary: '宿主 RPC 错误码表；错误处理必须 fail-closed。',
    scopes: ['rpc'],
  },
  {
    file: 'packages/utils/src/windows-native-fs.ts',
    symbol: 'NativeDeleteResult',
    topic: 'windows-native',
    risk: 'high',
    summary: 'Windows 原生句柄删除结果；非 deleted 状态必须保留目标并报告。',
    scopes: ['windows-native'],
  },
  {
    file: 'packages/utils/src/windows-native-fs.ts',
    symbol: 'WindowsNativeFsCapabilities',
    topic: 'windows-native',
    risk: 'high',
    summary: '原生能力声明；有能力不等于获得删除授权，缺失 Addon 时必须回退显式状态。',
    scopes: ['windows-native'],
  },
  {
    file: 'packages/shared/src/ai-workshop.ts',
    symbol: 'AiWorkshopEngineeringPlan',
    topic: 'ai-workshop',
    risk: 'high',
    summary: 'AI 工坊工程计划；计划必须经过人工审批，不能作为删除/安装授权。',
    scopes: ['ai-workshop'],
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
