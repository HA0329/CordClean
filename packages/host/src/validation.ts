import { z } from 'zod'

/** 插件工坊依赖声明：包名 → semver；具体合法性由 shared 静态校验再检查 */
const pluginDependencies = z.record(z.string().min(1).max(100), z.string().min(1).max(40)).optional()

/** AI 插件包文件：path 相对包目录，content 为文本 */
const MAX_AI_PLUGIN_FILES_BYTES = 16 * 1024 * 1024
const aiPluginFiles = z
  .array(
    z
      .object({
        path: z.string().min(1).max(240),
        content: z.string().max(300_000),
      })
      .strict(),
  )
  .max(50)
  .refine((files) => files.reduce((sum, file) => sum + Buffer.byteLength(file.content, 'utf8'), 0) <= MAX_AI_PLUGIN_FILES_BYTES, {
    message: '插件包文件总体积超过 16 MB 上限',
  })
  .optional()

/** AI 插件包清单（深度校验由 shared 的 validatePluginManifest 完成） */
const aiPluginManifest = z.record(z.string(), z.unknown()).optional()

/** 工坊草稿（供定点修复 / modify / 运行时测试复用；深度校验由插件端/宿主校验器完成） */
const aiWorkshopDraft = z.object({
  name: z.string().max(80),
  code: z.string().max(300000),
  notes: z.string().max(2000).optional(),
  dependencies: pluginDependencies,
  mode: z.enum(['native', 'worker']),
  kind: z.string().optional(),
  format: z.enum(['single-file', 'package']).optional(),
  manifest: aiPluginManifest,
  files: aiPluginFiles,
}).strict()

/** 有界的工坊计划传输结构；语义白名单仍由插件端 validateWorkshopEngineeringPlan 再校验。 */
const aiWorkshopPlan = z.object({
  schemaVersion: z.literal(1),
  summary: z.string().min(1).max(500),
  kind: z.enum(['cleaner', 'widget', 'active', 'desktop', 'integration']),
  services: z.array(z.string().max(80)).max(20),
  permissions: z.object({ network: z.literal(false), subprocess: z.literal(false) }).strict(),
  dependencies: z.array(z.object({ name: z.string().min(1).max(160), reason: z.string().max(240) }).strict()).max(8),
  files: z.array(z.object({ path: z.string().min(1).max(240), purpose: z.string().max(240) }).strict()).max(50),
  scanScope: z.array(z.string().max(180)).max(12),
  ui: z.enum(['none', 'declarative', 'page']),
  risks: z.array(z.string().max(240)).max(12),
  tests: z.array(z.string().max(240)).max(12),
}).strict()

/** 关键 RPC 的入参 schema；未列出的方法只要求 params 是对象 */
const schemas: Record<string, z.ZodTypeAny> = {
  'settings/patch': z.object({ patch: z.record(z.string(), z.unknown()) }).strict(),
  'settings/set': z.object({ path: z.string().min(1).max(200), value: z.unknown() }).strict(),
  'clean/audit-get': z.object({ sessionId: z.string().min(1).max(128) }).strict(),
  'clean/recovery-list': z.object({}).strict().optional(),
  'clean/recovery-inspect': z.object({ sessionId: z.string().min(1).max(128) }).strict(),
  'clean/start': z
    .object({
      itemIds: z.array(z.string()).optional(),
      dryRun: z.boolean().optional(),
      forceQuarantine: z.boolean().optional(),
    })
    .strict()
    .refine((value) => (value.itemIds?.length ?? 0) > 0, {
      message: 'itemIds 至少提供一个（不支持界面回传清理项）',
    }),
  'scan/start': z.object({ taskIds: z.array(z.string()).optional() }).strict(),
  'files/move': z
    .object({
      paths: z.array(z.string().min(1)).min(1).max(10_000),
      targetDir: z.string().min(1),
      link: z.boolean().optional(),
    })
    .strict(),
  'plugins/enable': z.object({ id: z.string().min(1) }).strict(),
  'plugins/bundle': z.object({ language: z.string().min(2).max(35).optional() }).strict(),
  'plugins/disable': z.object({ id: z.string().min(1) }).strict(),
  'plugins/reload': z.object({ id: z.string().min(1) }).strict(),
  'plugins/config': z.object({ id: z.string().min(1), config: z.record(z.string(), z.unknown()) }).strict(),
  'plugins/install': z
    .object({ path: z.string().min(1), allowCustomClean: z.boolean().optional(), acknowledgePermissions: z.boolean().optional() })
    .strict(),
  'plugins/install-native': z
    .object({ path: z.string().min(1).max(500), acknowledgePermissions: z.boolean().optional() })
    .strict(),
  'ui/contributions': z.object({}).strict().optional(),
  'ui/resolve': z
    .object({
      pluginId: z.string().min(1).max(120),
      id: z.string().min(1).max(120),
      params: z.record(z.string(), z.unknown()).optional(),
    })
    .strict(),
  'ui/command': z
    .object({
      pluginId: z.string().min(1).max(120),
      id: z.string().min(1).max(120),
      params: z.record(z.string(), z.unknown()).optional(),
    })
    .strict(),
  'plugins/uninstall': z.object({ id: z.string().min(1) }).strict(),
  'plugins/inspect-package': z.object({ path: z.string().min(1).max(500) }).strict(),
  'plugins/source-content': z.object({ id: z.string().min(1).max(120) }).strict(),
  'plugins/install-package': z
    .object({
      path: z.string().min(1).max(500),
      enable: z.boolean().optional(),
      upgrade: z.boolean().optional(),
      acknowledgePermissions: z.boolean().optional(),
    })
    .strict(),
  'plugins/uninstall-package': z.object({ id: z.string().min(1) }).strict(),
  'plugins/package-problems': z.object({}).strict().optional(),
  'plugins/client-url': z.object({ id: z.string().min(1).max(120) }).strict(),
  'quarantine/restore': z.object({ ids: z.array(z.string()).max(10_000) }).strict(),
  'quarantine/purge': z.object({ ids: z.array(z.string()).max(10_000).optional() }).strict(),
  'history/list': z.object({ limit: z.number().int().positive().max(1000).optional() }).strict().optional(),
  'app/open-path': z.object({ path: z.string().min(1) }).strict(),
  'app/open-editor': z.object({ path: z.string().min(1) }).strict(),
  'app/logs/recent': z.object({ limit: z.number().int().positive().max(2000).optional() }).strict().optional(),
  'ai/analyze': z
    .object({
      taskIds: z.array(z.string()).optional(),
      extraContext: z.string().max(4000).optional(),
      contextProviders: z.array(z.string()).max(20).optional(),
      image: z.object({ mime: z.string().min(1).max(100), data: z.string().min(1).max(8 * 1024 * 1024) }).optional(),
    })
    .strict()
    .optional(),
  'ai/rules/dry-run': z.object({ suggestion: z.record(z.string(), z.unknown()) }).strict(),
  'ai/plugin/draft': z.object({ requirement: z.string().min(1).max(2000) }).strict(),
  'ai/workshop/status': z.object({}).strict().optional(),
  'ai/workshop/import-installed': z.object({ pluginId: z.string().min(1).max(140) }).strict(),
  'ai/workshop/plan': z.object({ requirement: z.string().min(1).max(2000), profile: z.enum(['auto', 'cleaner', 'widget', 'active', 'desktop', 'integration']).optional() }).strict(),
  'ai/workshop/draft': z.object({ requirement: z.string().min(1).max(2000), profile: z.enum(['auto', 'cleaner', 'widget', 'active', 'desktop', 'integration']).optional(), plan: aiWorkshopPlan.optional() }).strict(),
  'ai/workshop/repair-file': z.object({ requirement: z.string().max(4000), filePath: z.string().min(1).max(240), content: z.string().max(300000), errors: z.array(z.string().max(500)).max(30), context: z.string().max(12000).optional() }).strict(),
  'ai/workshop/modify': z.object({ requirement: z.string().min(1).max(4000), profile: z.enum(['auto', 'cleaner', 'widget', 'active', 'desktop', 'integration']).optional(), draft: aiWorkshopDraft }).strict(),
  'ai/workshop/runtime-test': z.object({ draft: aiWorkshopDraft }).strict(),
'ai/workshop/cancel': z.object({}).strict().optional(),
  'ai/workshop/models': z.object({ refresh: z.boolean().optional() }).strict().optional(),
  'ai/plugin/validate': z
    .object({
      code: z.string().max(200_000),
      dependencies: pluginDependencies,
      native: z.boolean().optional(),
      format: z.enum(['single-file', 'package']).optional(),
      manifest: aiPluginManifest,
      files: aiPluginFiles,
    })
    .strict(),
  'ai/plugin/install': z
    .object({
      name: z.string().min(1).max(80),
      code: z.string().max(200_000),
      dependencies: pluginDependencies,
      acknowledgeDependencies: z.boolean().optional(),
      acknowledgePermissions: z.boolean().optional(),
      native: z.boolean().optional(),
      format: z.enum(['single-file', 'package']).optional(),
      manifest: aiPluginManifest,
      files: aiPluginFiles,
    })
    .strict(),
  'scheduler/authorize': z
    .object({
      planId: z.string().min(1).optional(),
      everyMinutes: z.number().int().min(15).max(1440).optional(),
      taskIds: z.array(z.string()).optional(),
    })
    .strict(),
  'scheduler/run': z.object({ planId: z.string().min(1).optional() }).strict().optional(),
  'scheduler/revoke': z.object({ planId: z.string().min(1).optional() }).strict().optional(),
}

export interface ValidationResult {
  ok: boolean
  message?: string
}

export function validateParams(method: string, params: unknown): ValidationResult {
  const schema = Object.hasOwn(schemas, method) ? schemas[method] : undefined
  if (!schema) {
    if (params === undefined || params === null) return { ok: true }
    if (typeof params !== 'object' || Array.isArray(params)) return { ok: false, message: '参数必须是对象' }
    return { ok: true }
  }
  const result = schema.safeParse(params ?? {})
  if (result.success) return { ok: true }
  const first = result.error.issues[0]
  return { ok: false, message: `${first?.path?.join('.') || 'params'}: ${first?.message ?? '参数不合法'}` }
}
