/**
 * AI 工坊运行时测试器（MVP）报告契约（v0.21.0）。
 *
 * 设计边界：
 * - 只在临时数据目录 + 临时夹具中运行真实 worker 插件，不执行 clean、不安装第三方依赖；
 * - 支持外部 v2 cleaner / widget / active；desktop/integration 仍在宿主进程内，仅静态检查；
 * - worker_threads 不是 OS 沙箱：该报告是「可运行的 smoke test 证据」，不是安全认证或安装授权。
 */

export type WorkshopRuntimeStepStatus = 'passed' | 'failed' | 'skipped' | 'warning'

export interface WorkshopRuntimeStep {
  id: string
  label: string
  status: WorkshopRuntimeStepStatus
  durationMs: number
  /** 简短结果/摘要，不含密钥与绝对临时路径。 */
  detail?: string
}

export interface WorkshopRuntimeIssue {
  step: string
  severity: 'error' | 'warning'
  message: string
  /** 尽量定位到草稿内文件，供日志驱动修复使用；无法定位时省略。 */
  file?: string
}

export interface WorkshopRuntimeTestReport {
  /** 没有 failed/warning 步骤且实际执行了插件时 true；skipped 时 false。 */
  ok: boolean
  status: 'passed' | 'failed' | 'skipped'
  kind: string
  pluginId?: string
  runtime?: string
  startedAt: number
  durationMs: number
  timeoutMs: number
  headline: string
  steps: WorkshopRuntimeStep[]
  issues: WorkshopRuntimeIssue[]
  logs: string[]
  /** 固定边界说明，随报告返回，提醒 UI 不要把运行时测试当作安全认证。 */
  limits: string
}

export const WORKSHOP_RUNTIME_SUPPORTED_KINDS = ['cleaner', 'widget', 'active'] as const

export const WORKSHOP_RUNTIME_LIMITS_NOTE =
  'MVP 仅支持 cleaner / widget / active（Windows 默认 os-sandbox 独立受限子进程，helper 不可用/回退时 worker_threads；非 Windows worker_threads），在临时数据目录与临时夹具中运行；不执行 clean、不自动安装第三方依赖；os-sandbox 仅写/删边界+Job 回收（读/网络未隔离），不是 OS 沙箱（也不是完整沙箱）；通过测试不等于安全认证或安装授权。'
