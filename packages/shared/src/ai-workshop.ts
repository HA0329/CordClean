import type { PluginKind } from './plugin-api.ts'
import type { PluginManifest, PluginManifestIssue } from './plugin-manifest.ts'

/** AI 插件工坊的生成目标；auto 允许模型根据需求选择插件类型。 */
export type AiWorkshopProfile = 'auto' | PluginKind

export interface AiWorkshopProfileInfo {
  id: AiWorkshopProfile
  label: string
  description: string
}

export const AI_WORKSHOP_PROFILES: readonly AiWorkshopProfileInfo[] = [
  { id: 'auto', label: '自动判断', description: '由模型根据需求选择最合适的 Cordis 插件类型。' },
  { id: 'cleaner', label: '清理插件', description: '注册 cleaner 任务，只扫描并上报候选；删除由 CordClean 安全内核执行。' },
  { id: 'widget', label: '界面组件', description: '使用 ctx.ui 提供概览卡片、状态项、页面和数据解析器。' },
  { id: 'active', label: '后台服务', description: '使用 Cordis 生命周期、事件、命令和可清理的定时任务。' },
  { id: 'desktop', label: '桌面扩展', description: '使用桌面窗口和托盘能力，同时处理 Web 壳不可用的情况。' },
  { id: 'integration', label: '集成插件', description: '连接宿主已有服务与事件；网络和子进程默认关闭，需显式审阅。' },
] as const

const PROFILE_GUIDANCE: Record<AiWorkshopProfile, string> = {
  auto: '根据用户需求选择唯一最合适的 kind；不要为了展示能力而混合多个插件类型。',
  cleaner: '本次 kind 固定为 cleaner。只通过 ctx.cleaner.define 注册任务；扫描只读并 scan.emit 候选，绝不直接删除、移动或修改文件。风险默认 caution，默认不勾选；targets 与 pathPolicy 必须明确。',
  widget: '本次 kind 固定为 widget。优先使用 contributes.overviewCards + ctx.ui.resolve；数据结构必须匹配 metric/text/list/progress。需要独立宿主侧边栏入口（进入「插件页面」分组）、复杂交互或页面级左侧导航时，创建 client/index.html 并声明 manifest.client={"mode":"page","entry":"client/index.html"}；可用可选 client.nav={label,icon,order} 调整入口标题/图标/顺序（默认 manifest.name/puzzle/0）；宿主自动挂载入口，核心导航不可修改，页面内导航只能在插件 iframe 内自建。',
  active: '本次 kind 固定为 active。后台逻辑必须放入 ctx.effect，并返回 clear 函数（清理函数）用于释放订阅、计时器和资源；提供至少一个可手动触发的 command；避免无界轮询、重复监听和常驻高频任务。',
  desktop: '本次 kind 固定为 desktop。使用 ctx.window 前声明 inject；明确说明仅 Electron 可用，Web 壳必须优雅降级；窗口和托盘资源必须随插件停用而释放。',
  integration: '本次 kind 固定为 integration。优先复用 CordClean 已注入服务和事件；网络/子进程默认不需要，若确实需要必须在 manifest 权限中声明并解释用途；不得收集或外传密钥。',
}

/** 返回可直接拼入 system prompt 的目标约束。 */
export function buildWorkshopProfilePrompt(profile: AiWorkshopProfile): string {
  const selected = AI_WORKSHOP_PROFILES.some((item) => item.id === profile) ? profile : 'auto'
  const info = AI_WORKSHOP_PROFILES.find((item) => item.id === selected)!
  return [
    `【本次生成目标】${info.label}（${selected}）`,
    info.description,
    PROFILE_GUIDANCE[selected],
    '输出必须遵循 Cordis 原生插件生命周期：export const name/kind/inject/contributes + export function apply(ctx)；注册、监听、定时器等副作用使用 ctx.effect 管理；不得使用旧式 defineCleanerPlugin/setup worker 契约。',
    '模型可以采用更强推理或多模态能力，但必须以当前宿主实际声明的服务、插件清单和 bridge 契约为准；不要臆造未来 API。遇到版本/能力不明时，将假设写入 notes，并避免调用未知接口。',
    '生成代码默认按不可信代码处理：静态检查与 testkit（pnpm plugin:test <目录>，只做静态检查/暂存演练，不执行代码、不安装依赖）不等于运行时沙箱；外部 cleaner/widget/active 包在 worker_threads 中运行（经 RPC façade 代理宿主服务，宿主是唯一删除入口，只支持 scan 候选），desktop/integration 与内置插件仍在宿主进程内；legacy worker 另有 JS 层能力守卫。worker 线程不是 OS 沙箱，不得声称已被 OS 沙箱隔离或“绝对安全”。所有异步工作必须有取消/超时/并发上限，所有订阅、计时器、窗口和资源必须在 dispose 时释放。',
  ].join('\n')
}

/** 生成前可审阅的插件工程计划；仅约束生成，不代表安装或执行授权。 */
export interface AiWorkshopEngineeringPlan {
  schemaVersion: 1
  summary: string
  kind: 'cleaner' | 'widget' | 'active' | 'desktop' | 'integration'
  services: string[]
  permissions: { network: false; subprocess: false }
  dependencies: Array<{ name: string; reason: string }>
  files: Array<{ path: string; purpose: string }>
  scanScope: string[]
  ui: 'none' | 'declarative' | 'page'
  risks: string[]
  tests: string[]
}

/* ------------------------------------------------------------------ */
/* 工坊 IDE 化：持久化项目工作区（v0.21.0）                              */
/* ------------------------------------------------------------------ */


export interface WorkshopWorkspaceFile {
  path: string
  content: string
  updatedAt: number
}

export interface WorkshopWorkspaceTestReport {
  at: number
  ok: boolean
  executed: boolean
  skipped?: string
  errors: string[]
  violations: string[]
  tasks: Array<{ taskId: string; drafts: number; bytes: number; errors: number; elapsedMs: number }>
  logs: string[]
}

export interface WorkshopWorkspaceSecurityReport {
  at: number
  ok: boolean
  errors: PluginManifestIssue[]
  warnings: PluginManifestIssue[]
  checks: string[]
}

export interface WorkshopWorkspaceInstallRecord {
  at: number
  pluginId: string
  version?: string
  action: 'install' | 'uninstall'
}

export interface WorkshopWorkspace {
  id: string
  name: string
  requirement: string
  createdAt: number
  updatedAt: number
  plan?: AiWorkshopEngineeringPlan
  manifest?: PluginManifest
  files: WorkshopWorkspaceFile[]
  lastTest?: WorkshopWorkspaceTestReport
  lastSecurity?: WorkshopWorkspaceSecurityReport
  installHistory: WorkshopWorkspaceInstallRecord[]
}

export interface WorkshopWorkspaceSummary {
  id: string
  name: string
  requirement: string
  createdAt: number
  updatedAt: number
  fileCount: number
  hasManifest: boolean
  lastTestOk?: boolean
  lastSecurityOk?: boolean
}
