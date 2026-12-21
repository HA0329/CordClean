import type { AiModelInfo, TaskDescriptor } from '@cordclean/shared'
import { AI_INTERFACE_LIMITS } from '@cordclean/shared'

/** AI 清理建议的自有产物过滤：CordClean 数据目录/测试临时目录不参与推荐。 */
export function isOwnArtifact(value: string, dataDir?: string): boolean {
  const normalized = String(value ?? '').replace(/\//g, '\\').toLowerCase()
  if (!normalized) return false
  const root = String(dataDir ?? '').replace(/\//g, '\\').toLowerCase().replace(/\\+$/, '')
  if (root && (normalized === root || normalized.startsWith(root + '\\'))) return true
  return normalized.split('\\').some((segment) => /^(cordclean-|cc-usability-)/.test(segment))
}

/** 当前模型的能力上限（来自 /models 缓存或内置目录）。 */
export function modelLimits(
  cache: { models?: AiModelInfo[] } | undefined,
  modelId: string,
): { contextWindow: number; maxOutputTokens: number } {
  const model = cache?.models?.find((item) => item.id === modelId)
  return {
    contextWindow: model?.contextWindow ?? AI_INTERFACE_LIMITS.modelFallback.contextWindow,
    maxOutputTokens: model?.maxOutputTokens ?? AI_INTERFACE_LIMITS.modelFallback.maxOutputTokens,
  }
}

/** 给插件生成器的项目能力上下文（不发送源码/用户数据，只发送契约与任务清单）。 */
export function buildPluginProjectBrief(tasks: ReadonlyArray<TaskDescriptor>): string {
  return [
    '【CordClean 项目上下文】',
    '定位：Windows 模块化清理工具的 Cordis 插件系统；默认生成原生 Cordis v2 多文件插件包（index.mjs + 可选 lib/ 与 client/），不是独立脚本或旧式 worker。',
    '目录结构（仅用于理解分层，不要 import 这些包）：',
    '  apps/web、apps/desktop：Web/Electron 外壳',
    '  packages/core/domains：cleaner/engine、safety（path-policy/quarantine/executor）、kernel（plugins/settings/ui/window）',
    '  packages/shared：PluginKind、UI 贡献、RPC、清理任务契约',
    '  packages/ui：Vue 页面与插件卡片/状态/命令渲染',
    '宿主服务契约：',
    '  ctx.cleaner.define({ id,name,category,risk,defaultSelected,targets,scan(scan) })；scan 只 emit 候选',
    '  ctx.ui.resolve(pluginName,id,fn) / ctx.ui.command(pluginName,id,fn) / ctx.ui.emit / ctx.ui.notify',
    '  ctx.system.env.get(name)、ctx.pathPolicy.check(path)、ctx.settings.get()',
    '  ctx.system.info() → { platform,release,arch,hostname,cpuModel,cpuCores,memoryTotal,memoryFree,uptimeSeconds,nodeVersion,elevated,username,disks:[{mount,total,free,used}],hotspots:[{label,path,bytes}],collectedAt }；ctx.system.live() → { memoryTotal,memoryFree,uptimeSeconds,disks,collectedAt }；disks() → DiskInfo[]；hotspots() → [{label,path,bytes}]。容量为字节；占用率自行计算，不提供 cpuUsagePercent 或 live.memory/live.mem。',
    '  ctx.window.open/createTray 仅 Electron 桌面壳',
    'UI 数据：metric={value,unit?}；text={text}；list=string[] 或 {items:string[]}；progress={value,max}；info={rows:[{label,value,hint?,tone?}]}（最多 24 行，tone 仅 default/good/warn/danger；可选 dashboard:{uptime:{seconds,collectedAt,bootAt?},metrics:[{id,label,value,hint?,percent?,tone?,trend?}],disks?:[{mount,total,used,free,percent,system?}],groups?:[{title,rows}],note?}，须同时保留 rows，非法时宿主回退 rows）',
    '插件页/页面只渲染 export const contributes = { overviewCards?, slots?, statusItems?, commands?, pages? } 或 ctx.ui.register(...) 注册的声明式贡献；contributes.slots 仅限 overview.cards、overview.banners、overview.system、plugins.header，按 order 排序。带 resolve 的 slot 必须用 ctx.ui.resolve(name, 同一个 resolve 值, fn) 取数，省略 resolve 时使用 fallback；旧 overviewCards 省略 resolve 时按 id 取数。cleaner 也可贡献只读摘要卡片（参考内置 large-files 2.0），所有注册副作用必须经 ctx.effect 登记并清理。widget/active/desktop 至少提供一个 commands 手动入口。',
    '可选展示元数据：manifest.icon/locale/detail、locale/<lang>.json 与 docs 详情 Markdown；仅用于展示，读取失败只产生诊断，不改变权限或运行时。',
    '内置清理任务（不要重复定义；可以按需组合/补充）：' + (tasks.length ? tasks.map((task) => `${task.id}（${task.name}，${task.category}/${task.risk}）`).join('、') : '暂无'),
  ].join('\n')
}
