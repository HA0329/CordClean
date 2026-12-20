/**
 * shortcuts 的可信内置 worker 入口（v0.22.0）。
 *
 * 该文件由 `scripts/build-builtin-workers.mjs` 用 esbuild 打包为自包含 ESM
 * （`builtin-workers/shortcuts.mjs`），交给 NativeWorkerProxy 的 worker_threads 运行。
 * 只复用 shortcuts 的纯扫描/解析逻辑；不加载 Cordis 宿主的 defineCleanerPlugin /
 * Schemastery；配置使用 worker 运行时支持的函数式 `Config`。
 *
 * 与进程内回退入口（src/index.ts）保持相同任务 id、元数据与扫描边界：
 * - 只报告 `.lnk` / `.url` 快捷方式文件本身，不写目标；
 * - 删除由宿主清理引擎完成，worker 不注册 clean 回调；
 * - 不是 OS 沙箱：worker_threads 共享宿主进程与 Node 权限。
 */
import { exists } from '@cordclean/utils'
import { candidateDirs, scanShortcutDirs, type ShortcutsConfig } from './index.ts'

export const name = 'shortcuts'
export const version = '2.0.0'
export const kind = 'cleaner'
export const inject = ['cleaner', 'pathPolicy', 'system']
export const description = '清理开始菜单、桌面与快速启动栏中指向已删除程序的失效快捷方式（.lnk 死链、指向本地文件的失效 .url）'

/** worker 运行时的函数式配置：默认值与进程内 Schemastery Config 一致。 */
export function Config(raw?: Partial<ShortcutsConfig>): ShortcutsConfig {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  return {
    includeStartup: input.includeStartup === true,
    includeDesktop: input.includeDesktop !== false,
  }
}

/** 与 src/index.ts 的 setup 保持同一注册逻辑；ctx 为 NativeWorkerProxy 暴露的能力子集。 */
export async function apply(ctx: any, rawConfig?: Partial<ShortcutsConfig>): Promise<void> {
  const config = Config(rawConfig)
  const env = ctx.system.env

  // 保留全部候选根（不在这里过滤不存在目录）：扫描时由 reportRoot('unsupported') 记录。
  const dirs = candidateDirs(env, config)
  for (const dir of dirs) {
    if (!(await exists(dir))) continue
    ctx.effect(() => ctx.pathPolicy.addRoot(dir, 'shortcuts'))
  }

  ctx.effect(() =>
    ctx.cleaner.define({
      id: 'broken-shortcuts',
      name: '失效快捷方式',
      description: '检查开始菜单、桌面与快速启动栏中的 .lnk/.url，找出目标已不存在的死链',
      category: 'apps',
      risk: 'risky',
      icon: 'link',
      defaultSelected: false,
      requiresAdmin: false,
      estimatedMs: 2000,
      targets: dirs,
      tips: [
        '只删除 .lnk/.url 快捷方式文件本身，不会影响它指向的程序或文件',
        '网络地址、UNC 网络路径、离线磁盘与「此电脑/回收站」等系统入口一律跳过，不做判定',
        'MSI 广告式快捷方式与 UWP/Store 应用入口（shell:AppsFolder）由系统管理，一律跳过',
        '「启动」文件夹默认不扫描，避免与启动项管理插件重复',
      ],
      async scan(scan: any) {
        const stats = await scanShortcutDirs(scan, {
          dirs,
          includeStartup: config.includeStartup,
          env: scan.env,
          signal: scan.signal,
        })
        const skipped = Object.entries(stats.skipped)
          .map(([reason, count]) => `${reason}:${count}`)
          .join(' ')
        scan.logger.debug(
          `失效快捷方式：发现 ${stats.broken} 个失效项（.lnk 死链 / 失效 .url）` +
            (skipped ? `，跳过 ${skipped}` : '') +
            (stats.tooLarge ? `，超大文件 ${stats.tooLarge}` : ''),
        )
      },
    }),
  )
}
