/**
 * 第48.2轮：人工维护的扫描安全语义。
 *
 * 这些内容**不是生成物**：自动生成器只能提取类型、字段、来源和哈希，
 * 不得把“哪些状态禁止自动清理”“哪些异常必须 fail-closed”等安全判断
 * 自动推断成知识。人工规则与生成事实分开版本化，`checkSdkContext()`
 * 只验证规则引用的符号/主题是否仍存在，不替人做安全判断。
 */

import type { SdkManualSafety } from './sdk-context.ts'

export const SDK_MANUAL_SAFETY_VERSION = 'round49.3'

export const SDK_MANUAL_SAFETY: SdkManualSafety = {
  schemaVersion: 1,
  version: SDK_MANUAL_SAFETY_VERSION,
  updatedAt: '2026-12-13',
  rules: [
    {
      id: 'scan-coverage-is-not-delete-authorization',
      title: '扫描覆盖证据不是删除授权',
      severity: 'blocking',
      text:
        'ScanCoverage/ScanCompleteness 只描述插件声明的扫描范围与完整性。即使 complete，也不代表宿主已授权删除；' +
        '删除仍必须经过 CleanTicket、执行前复核、路径策略和用户选择。插件不得因为覆盖完整而自行删除文件。',
      requiredTopics: ['scan'],
      requiredSymbols: ['ScanCoverage', 'ScanCompleteness'],
    },
    {
      id: 'scan-integrity-missing-context',
      title: '扫描上下文不能只凭布尔值理解',
      severity: 'blocking',
      text:
        'TaskScanContext 中的 reportRoot/markIncomplete/addError 是覆盖证据入口；' +
        '插件必须逐根登记最终状态，不能把“任务函数返回”当作“所有范围都已扫描”。' +
        '缺失、不可访问、取消、截断或错误存在时，宿主按 fail-closed 处理自动清理。',
      requiredTopics: ['scan'],
      requiredSymbols: ['TaskScanContext', 'ScanCompleteness'],
    },
    {
      id: 'incomplete-scan-blocks-auto-clean',
      title: '不完整扫描必须阻断自动清理',
      severity: 'blocking',
      text:
        'getScanCompleteness() 交叉核验任务状态、错误、取消、截断和覆盖证据；' +
        'status 不为 complete 时自动清理必须阻断。模型不得把 partial/cancelled/limited 解释为可清理。',
      requiredTopics: ['scan'],
      requiredSymbols: ['ScanCompleteness'],
    },
    {
      id: 'runtime-plugin-is-not-a-sandbox',
      title: '原生插件不是安全沙箱',
      severity: 'warning',
      text:
        '静态检查、Worker 或 Manifest 权限声明都不构成 OS 级安全沙箱；AI 生成的原生 Cordis 插件拥有宿主用户权限，' +
        '不得在生成说明或界面中宣称“已沙箱隔离/绝对安全”。',
    },
    {
      id: 'minimal-powers',
      title: '权限必须最小化',
      severity: 'blocking',
      text:
        'Manifest permissions 与 export inject 必须一致；network/subprocess 默认 false；' +
        '增加权限或依赖必须说明必要性并进入人工审批，不能由模型自行放宽。',
      requiredTopics: ['manifest'],
      requiredSymbols: ['PluginManifest', 'PluginPermissions'],
    },
    {
      id: 'path-policy-is-readonly',
      title: '路径策略是只读查询，不是插件可授予的权限',
      severity: 'blocking',
      text:
        'PathPolicyLike 只提供检查/查询接口；插件不能通过 UI、AI 生成物或自报权限修改清理辖区。' +
        'PathPolicyCheck 的 protected/outside/reparse/name-denied 必须被当作拒绝。',
      requiredTopics: ['filesystem'],
      requiredSymbols: ['PathPolicyLike', 'PathPolicyCheck'],
    },
    {
      id: 'executor-ticket-is-only-delete-path',
      title: '删除必须经过执行器与一次性票据',
      severity: 'blocking',
      text:
        'ExecutorLike 是唯一删除出口；CompensateLike 签发一次性票据，执行前必须复核。' +
        '插件、AI 代码和 UI 都不能绕过票据直接删除。',
      requiredTopics: ['executor', 'compensation'],
      requiredSymbols: ['ExecutorLike', 'CompensateLike', 'CleanReport'],
    },
    {
      id: 'quarantine-is-not-trust-boundary',
      title: '隔离区清单来自用户可写目录，不能直接信任',
      severity: 'blocking',
      text:
        'QuarantineRecord 的 originalPath/storedName 可能被篡改；恢复前必须校验路径与记录结构。' +
        'QuarantineLike.restore 不是任意路径写入接口，隔离区失败时原文件必须保留。',
      requiredTopics: ['quarantine'],
      requiredSymbols: ['QuarantineLike', 'QuarantineRecord'],
    },
    {
      id: 'recovery-must-not-auto-replay',
      title: '恢复核对不能变自动重放',
      severity: 'blocking',
      text:
        'CleanAuditItem/CleanReport 是历史证据，不是重新执行删除或恢复的授权；' +
        '中断会话只能进入人工核对，不能自动重放票据。',
      requiredTopics: ['compensation'],
      requiredSymbols: ['CleanAuditItem', 'CleanReport'],
    },
    {
      id: 'plugin-install-requires-human-approval',
      title: '安装、升级、卸载必须保留人工审批',
      severity: 'blocking',
      text:
        'PluginManagerLike 的安装/升级/卸载能力必须经过宿主审阅、权限确认和事务清理；' +
        'PluginPackageReview/Manifest 是审阅证据，不是模型或界面的安装授权。',
      requiredTopics: ['plugin-install', 'plugin-lifecycle'],
      requiredSymbols: ['PluginManagerLike', 'PluginPackageReview', 'PluginManifest'],
    },
    {
      id: 'windows-native-is-not-authorization',
      title: '原生能力可用不等于删除授权',
      severity: 'blocking',
      text:
        'NativeDeleteResult 的非 deleted 状态必须保留目标；WindowsNativeFsCapabilities 只描述能力，' +
        '不能据此跳过路径策略、票据和执行前复核。Addon 缺失时必须走显式回退状态。',
      requiredTopics: ['windows-native'],
      requiredSymbols: ['NativeDeleteResult', 'WindowsNativeFsCapabilities'],
    },
    {
      id: 'error-codes-do-not-grant-permissions',
      title: '错误码与失败响应不是继续操作的许可',
      severity: 'blocking',
      text:
        'RpcFailure/RpcError 只用于分类失败；调用方不得把错误、超时或部分结果当作成功，' +
        '更不得在错误后继续删除或安装。',
      requiredTopics: ['errors'],
      requiredSymbols: ['RpcFailure', 'RpcError'],
    },
  ],
  // 48.2 的试点范围：清理类生成必须先有扫描完整性契约。
  // 48.7 扩展 CleanItem/TaskDefinition/Manifest/RPC 后，在这里追加对应主题/符号。
  scopeRequirements: {
    default: ['manifest', 'plugin-lifecycle', 'rpc'],
    cleanup: [
      'scan',
      'clean-item',
      'task',
      'manifest',
      'rpc',
      'filesystem',
      'executor',
      'compensation',
      'quarantine',
      'plugin-install',
    ],
    plugin: ['manifest', 'plugin-lifecycle', 'plugin-install'],
    rpc: ['rpc', 'errors'],
    // UI 知识缺失由 checker 降级为 partial（warning），不作为关键安全上下文阻断。
    filesystem: ['filesystem'],
    execution: ['executor', 'compensation'],
    quarantine: ['quarantine'],
    errors: ['errors'],
    'windows-native': ['windows-native'],
  },
  scopeSymbols: {
    default: ['PluginManifest', 'PluginPermissions', 'PluginManagerLike', 'PluginRuntimeInfo', 'ApiMap'],
    cleanup: [
      'TaskScanContext',
      'ScanCoverage',
      'ScanCompleteness',
      'CleanItem',
      'TaskDefinition',
      'PluginManifest',
      'PluginPermissions',
      'PathPolicyLike',
      'PathPolicyCheck',
      'ExecutorLike',
      'CompensateLike',
      'CleanReport',
      'QuarantineLike',
      'QuarantineRecord',
    ],
    plugin: ['PluginManifest', 'PluginPermissions', 'PluginManagerLike', 'PluginRuntimeInfo', 'PluginPackageReview'],
    rpc: ['ApiMap', 'RpcFailure', 'RpcError', 'RPC_ERRORS'],
    filesystem: ['PathPolicyLike', 'PathPolicyCheck'],
    execution: ['ExecutorLike', 'CompensateLike', 'CleanReport'],
    quarantine: ['QuarantineLike', 'QuarantineRecord'],
    errors: ['RpcFailure', 'RpcError'],
    'windows-native': ['NativeDeleteResult', 'WindowsNativeFsCapabilities'],
  },
}
