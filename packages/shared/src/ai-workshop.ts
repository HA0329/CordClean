import type { PluginKind } from './plugin-api.ts'
import { formatRuntimeBoundarySummary } from './project-baseline.ts'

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
  { id: 'widget', label: '界面组件', description: '使用 ctx.ui 提供概览卡片、具名 list slots、状态项、页面和数据解析器。' },
  { id: 'active', label: '后台服务', description: '使用 Cordis 生命周期、事件、命令和可清理的定时任务。' },
  { id: 'desktop', label: '桌面扩展', description: '使用桌面窗口和托盘能力，同时处理 Web 壳不可用的情况。' },
  { id: 'integration', label: '集成插件', description: '连接宿主已有服务与事件；网络和子进程默认关闭，需显式审阅。' },
] as const

const PROFILE_GUIDANCE: Record<AiWorkshopProfile, string> = {
  auto: '根据用户需求选择唯一最合适的 kind；不要为了展示能力而混合多个插件类型。',
  cleaner: '本次 kind 固定为 cleaner。只通过 ctx.cleaner.define 注册任务；扫描只读并 scan.emit 候选，绝不直接删除、移动或修改文件。风险默认 caution，默认不勾选；targets 与 pathPolicy 必须明确。可用 export const contributes.slots（metric/list/text/info）与 ctx.ui.resolve 贡献只读摘要（扫描后内存汇总；参考内置 large-files 2.0），不要把摘要 UI 当作删除入口。',
widget: '本次 kind 固定为 widget。优先使用 contributes.slots（slot 仅限 overview.cards/overview.banners/overview.system/plugins.header；字段 slot/id/type/title/description?/resolve?/fallback?/refreshMs?/order?，order 为 -1000..1000 整数）或旧 contributes.overviewCards + ctx.ui.resolve；数据结构必须匹配 metric/text/list/progress/info（info 为 {rows:[{label,value,hint?,tone?}]} 键值网格，最多 24 行；可选 dashboard 为 {uptime:{seconds,collectedAt,bootAt?},metrics:[{id,label,value,hint?,percent?,tone?,trend?}],disks?,groups?,note?} 的受控增强仪表盘，运行时长由宿主每秒走时，非法时回退 rows）。带 resolve 用 ctx.ui.resolve(name, id, fn) 取数，省略 resolve 时用 fallback；未知 slot、重复 id、非法 type/order 会使启用失败，slots 不是任意组件入口。需要独立宿主侧边栏入口（进入「插件页面」分组）、复杂交互或页面级左侧导航时，创建 client/index.html 并声明 manifest.client={"mode":"page","entry":"client/index.html"}；可用可选 client.nav={label,icon,order} 调整入口标题/图标/顺序（默认 manifest.name/puzzle/0）；宿主自动挂载入口，核心导航不可修改，页面内导航只能在插件 iframe 内自建。',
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
    '展示元数据可选：manifest.icon（包内图片，≤64 KiB）、locale（BCP 47 默认语言）、detail（包内 .md/.markdown 备用详情）；可提供 locale/<lang>.json（meta.title/description/detail，最多 16 个、每个 ≤64 KiB）与详情 Markdown（≤256 KiB）。缺省回退 manifest.name/description；无效字段只产生 diagnostics、不阻止加载；这些只用于展示，不是签名/可信证明。',
    '只读系统服务数据形状（worker 外部插件可用 ctx.system）：info() → { platform, release, arch, hostname, cpuModel, cpuCores, memoryTotal, memoryFree, uptimeSeconds, nodeVersion, elevated, username, disks:[{mount,label?,filesystem?,total,free,used}], hotspots:[{label,path,bytes}], collectedAt }；live() → { memoryTotal, memoryFree, uptimeSeconds, disks:[...], collectedAt }；disks() → DiskInfo[]；hotspots(signal?) → [{label,path,bytes}]。内存/磁盘容量均为字节；内存占用率需用 (memoryTotal-memoryFree)/memoryTotal 自行计算。info/live 不提供 cpuUsagePercent 或 live.memory/live.mem 对象，不要臆造这些字段。',
    '模型可以采用更强推理或多模态能力，但必须以当前宿主实际声明的服务、插件清单和 bridge 契约为准；不要臆造未来 API。遇到版本/能力不明时，将假设写入 notes，并避免调用未知接口。',
    `生成代码默认按不可信代码处理：静态检查与 testkit（pnpm plugin:test <目录>，只做静态检查/暂存演练，不执行代码、不安装依赖）不等于运行时沙箱；宿主是唯一删除入口，外部 cleaner 只支持 scan 候选。${formatRuntimeBoundarySummary()} 所有异步工作必须有取消/超时/并发上限，所有订阅、计时器、窗口和资源必须在 dispose 时释放。`,
    '生成结果应能通过工坊的「临时环境运行时测试器」（MVP：cleaner/widget/active；在临时数据目录/夹具中以真实 os-sandbox 或 worker_threads 回退运行，执行安装、启用、Config、只读扫描、UI resolver/command、禁用与卸载；不执行 clean、不自动安装第三方依赖）：优先零依赖、不联网/不启动子进程；cleaner 至少注册一个清理任务，widget/active 的 resolver 与 command 在无参数调用时也应返回可用结果。运行时测试通过不等于安全认证或完整 OS 沙箱。',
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
