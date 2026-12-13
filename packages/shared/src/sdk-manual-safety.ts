/**
 * 第48.2轮：人工维护的扫描安全语义。
 *
 * 这些内容**不是生成物**：自动生成器只能提取类型、字段、来源和哈希，
 * 不得把“哪些状态禁止自动清理”“哪些异常必须 fail-closed”等安全判断
 * 自动推断成知识。人工规则与生成事实分开版本化，`checkSdkContext()`
 * 只验证规则引用的符号/主题是否仍存在，不替人做安全判断。
 */

import type { SdkManualSafety } from './sdk-context.ts'

export const SDK_MANUAL_SAFETY_VERSION = 'round48.7'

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
  ],
  // 48.2 的试点范围：清理类生成必须先有扫描完整性契约。
  // 48.7 扩展 CleanItem/TaskDefinition/Manifest/RPC 后，在这里追加对应主题/符号。
  scopeRequirements: {
    default: ['manifest'],
    cleanup: ['scan', 'clean-item', 'task', 'manifest', 'rpc'],
    plugin: ['manifest'],
    rpc: ['rpc'],
    // UI 知识缺失只降低为 partial（见 checker 的 warning），不作为关键安全上下文阻断。
  },
  scopeSymbols: {
    default: ['PluginManifest', 'PluginPermissions'],
    cleanup: [
      'TaskScanContext',
      'ScanCoverage',
      'ScanCompleteness',
      'CleanItem',
      'TaskDefinition',
      'PluginManifest',
      'PluginPermissions',
    ],
    plugin: ['PluginManifest', 'PluginPermissions'],
    rpc: ['ApiMap'],
  },
}
