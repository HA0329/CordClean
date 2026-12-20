/**
 * 声明式 bundle patch（CordClean v0.32.0；DSH cordis.patch.yml 的 JSON 子集）。
 *
 * 只允许声明“插件行”的 insert / update 与纯 JSON config，不支持 YAML、`!!js`
 * 表达式、任意模块加载或运行时代码求值；行 id 必须对应受信任内置插件。
 * 后一个层的同 id 行覆盖前一层：config 整块替换（与 DSH 一致），disabled 可按字段覆盖。
 */

export interface BundlePatchRow {
  id: string
  /** 受信任插件包名或插件 id；insert 时缺省为受信清单包名 */
  name?: string
  /** true = 该行默认禁用；false = 默认启用；未声明则保留/采用默认 */
  disabled?: boolean
  /** 整块替换的纯 JSON config；不支持函数/表达式 */
  config?: Record<string, unknown>
}

export interface BundlePatchInsertEntry {
  insert: BundlePatchRow[]
}

export type BundlePatchEntry = BundlePatchRow | BundlePatchInsertEntry
export type BundlePatchDocument = BundlePatchEntry[]

export interface BundlePatchValidation {
  ok: boolean
  errors: string[]
  entries?: BundlePatchDocument
}

export interface TrustedBundlePlugin {
  id: string
  packageName?: string
}

export interface ResolvedBundleRow extends BundlePatchRow {
  name: string
  disabled: boolean
  /** 最后修改该行的层序号（从 0 开始） */
  sourceLayer: number
}

export interface BundlePatchResolution {
  rows: ResolvedBundleRow[]
  errors: string[]
}

const BUNDLE_ROW_ID_RE = /^[a-z0-9][a-z0-9-]{1,39}$/
const ROW_KEYS = new Set(['id', 'name', 'disabled', 'config'])
const MAX_ENTRIES = 128
const MAX_INSERT_ROWS = 64
const MAX_CONFIG_BYTES = 64 * 1024

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function validateRow(raw: unknown, where: string, errors: string[]): BundlePatchRow | undefined {
  const errorCountBefore = errors.length
  if (!isPlainRecord(raw)) {
    errors.push(`${where} 必须是对象`)
    return undefined
  }
  for (const key of Object.keys(raw)) {
    if (!ROW_KEYS.has(key)) errors.push(`${where} 包含未知字段：${key}`)
  }
  const id = typeof raw.id === 'string' ? raw.id.trim() : ''
  if (!BUNDLE_ROW_ID_RE.test(id)) errors.push(`${where}.id 必须是 2..40 位小写字母/数字/连字符`)
  let name: string | undefined
  if (raw.name !== undefined) {
    name = typeof raw.name === 'string' ? raw.name.trim() : ''
    if (!name || name.length > 160) errors.push(`${where}.name 必须是 1..160 字符的非空字符串`)
  }
  if (raw.disabled !== undefined && typeof raw.disabled !== 'boolean') errors.push(`${where}.disabled 必须是布尔值`)
  const disabled = typeof raw.disabled === 'boolean' ? raw.disabled : undefined
  let config: Record<string, unknown> | undefined
  if (raw.config !== undefined) {
    if (!isPlainRecord(raw.config)) errors.push(`${where}.config 必须是纯 JSON 对象`)
    else {
      let text = ''
      try {
        text = JSON.stringify(raw.config)
      } catch {
        errors.push(`${where}.config 无法序列化为 JSON`)
      }
      if (text.length > MAX_CONFIG_BYTES) errors.push(`${where}.config 超过 ${MAX_CONFIG_BYTES} 字节上限`)
      else if (/!!js|!!js\b|=>|function\s*\(/.test(text)) errors.push(`${where}.config 不允许函数/表达式（不支持 !!js）`)
      else config = cloneJson(raw.config)
    }
  }
  if (errors.length > errorCountBefore) return undefined
  return {
    id,
    ...(name !== undefined ? { name } : {}),
    ...(disabled !== undefined ? { disabled } : {}),
    ...(config !== undefined ? { config } : {}),
  }
}

/** 校验单个 bundle patch 文档（顶层为条目数组）。 */
export function validateBundlePatchDocument(input: unknown): BundlePatchValidation {
  const errors: string[] = []
  if (!Array.isArray(input)) return { ok: false, errors: ['bundle patch 必须是条目数组'] }
  if (input.length > MAX_ENTRIES) errors.push(`bundle patch 条目不能超过 ${MAX_ENTRIES} 个`)
  const entries: BundlePatchDocument = []
  const inserted = new Set<string>()
  input.slice(0, MAX_ENTRIES).forEach((raw, index) => {
    const where = `patch[${index}]`
    if (!isPlainRecord(raw)) {
      errors.push(`${where} 必须是对象`)
      return
    }
    if ('insert' in raw) {
      for (const key of Object.keys(raw)) if (key !== 'insert') errors.push(`${where} insert 条目不能包含其它字段：${key}`)
      if (!Array.isArray(raw.insert) || raw.insert.length === 0) {
        errors.push(`${where}.insert 必须是非空数组`)
        return
      }
      if (raw.insert.length > MAX_INSERT_ROWS) errors.push(`${where}.insert 最多 ${MAX_INSERT_ROWS} 行`)
      const rows: BundlePatchRow[] = []
      raw.insert.slice(0, MAX_INSERT_ROWS).forEach((row, rowIndex) => {
        const before = errors.length
        const valid = validateRow(row, `${where}.insert[${rowIndex}]`, errors)
        if (errors.length > before || !valid) return
        if (inserted.has(valid.id)) errors.push(`${where}.insert 重复 id：${valid.id}`)
        else {
          inserted.add(valid.id)
          rows.push(valid)
        }
      })
      if (rows.length > 0) entries.push({ insert: rows })
      return
    }
    const before = errors.length
    const valid = validateRow(raw, where, errors)
    if (valid && errors.length === before) entries.push(valid)
  })
  return errors.length > 0 ? { ok: false, errors } : { ok: true, errors, entries }
}

/**
 * 按层解析 bundle patch。layers[0] 通常为官方基础层，其后为用户/其它 bundle 覆盖层。
 * 仅 insert 能创建行；按 id 的条目只能更新已存在的行。未知/未受信任的 id 记录错误。
 */
export function resolveBundlePatchLayers(
  trusted: readonly TrustedBundlePlugin[],
  layers: readonly BundlePatchDocument[],
): BundlePatchResolution {
  const errors: string[] = []
  const trustedById = new Map(trusted.map((plugin) => [plugin.id, plugin]))
  const rows = new Map<string, ResolvedBundleRow>()
  const verifyTrusted = (row: BundlePatchRow, where: string): TrustedBundlePlugin | undefined => {
    const plugin = trustedById.get(row.id)
    if (!plugin) {
      errors.push(`${where}: 未登记的受信任插件行 ${row.id}`)
      return undefined
    }
    if (row.name !== undefined && row.name !== plugin.packageName && row.name !== plugin.id) {
      errors.push(`${where}: 行 ${row.id} 的 name=${row.name} 与受信任插件 ${plugin.packageName ?? plugin.id} 不一致`)
      return undefined
    }
    return plugin
  }
  layers.forEach((layer, layerIndex) => {
    layer.forEach((entry, entryIndex) => {
      const where = `layer[${layerIndex}][${entryIndex}]`
      if ('insert' in entry) {
        for (const raw of entry.insert) {
          const plugin = verifyTrusted(raw, where)
          if (!plugin) continue
          if (rows.has(raw.id)) {
            errors.push(`${where}: insert 了已存在的行 ${raw.id}`)
            continue
          }
          rows.set(raw.id, {
            id: raw.id,
            name: raw.name ?? plugin.packageName ?? plugin.id,
            disabled: raw.disabled === true,
            ...(raw.config ? { config: cloneJson(raw.config) } : {}),
            sourceLayer: layerIndex,
          })
        }
        return
      }
      const plugin = verifyTrusted(entry, where)
      if (!plugin) return
      const current = rows.get(entry.id)
      if (!current) {
        errors.push(`${where}: 更新了不存在的行 ${entry.id}`)
        return
      }
      if (entry.name !== undefined) current.name = entry.name
      if (entry.disabled !== undefined) current.disabled = entry.disabled
      // DSH：config 是整块替换，不深合并。
      if (entry.config !== undefined) current.config = cloneJson(entry.config)
      current.sourceLayer = layerIndex
    })
  })
  return { rows: [...rows.values()], errors }
}

/** 读取一个已经校验过的 patch 文档（浅类型守卫，供核心/生成脚本统一调用）。 */
export function parseBundlePatchDocument(text: string): BundlePatchValidation {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    return { ok: false, errors: [`bundle patch 不是合法 JSON：${(error as Error).message}`] }
  }
  return validateBundlePatchDocument(value)
}
