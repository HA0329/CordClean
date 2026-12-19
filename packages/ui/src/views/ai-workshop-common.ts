/** AI 插件工坊展示模型的通用常量与纯工具（从 ai-workshop-view-model.ts 拆出）。 */
/** 需求最大长度（超出部分截断，避免把超大文本塞进请求/存储） */
export const MAX_REQUIREMENT_LENGTH = 4_000

/** 本地草稿历史最多保留条数 */
export const MAX_DRAFT_HISTORY = 6

/** 单个草稿快照的 JSON 字符上限（约等于字符数，用于防止 localStorage 被写爆） */
export const MAX_SNAPSHOT_CHARS = 640_000

/** 整个历史序列化后的字符上限 */
export const MAX_HISTORY_CHARS = 1_400_000

/** 本地草稿历史的 localStorage key */
export const WORKSHOP_DRAFTS_KEY = 'cordclean.workshop.drafts'

/** 单个草稿文件数量上限（与宿主安装校验保持一致） */
export const MAX_DRAFT_FILES = 50

/** 单个草稿文件内容字符上限（与宿主安装校验的 256KB 接近） */
export const MAX_DRAFT_FILE_CHARS = 300_000

/** 危险 API 扫描的最大字符数，避免超大草稿拖慢界面 */
const MAX_RISK_SCAN_CHARS = 1_000_000

/** 错误信息展示前的最大长度 */
const MAX_SAFE_ERROR_LENGTH = 280

/* ------------------------------------------------------------------ */
/* 通用小工具                                                          */
/* ------------------------------------------------------------------ */

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return isRecord(value) ? value : undefined
}

/** 稳定短哈希（FNV-1a）：只用于生成本地草稿 id，不用于安全用途 */
export function stableHash(text: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/** 压缩空白并截断，用于列表展示 */
export function shortText(input: unknown, max = 72): string {
  const text = String(input ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (text.length <= max) return text
  return text.slice(0, Math.max(1, max - 1)) + '…'
}

export function utf8Bytes(text: string): number {
  try {
    return new TextEncoder().encode(text).length
  } catch {
    return text.length
  }
}

/** 需求归一化：只接受字符串，去首尾空白、截断超长内容；空串表示未填写 */
export function normalizeRequirement(input: unknown): string {
  if (typeof input !== 'string') return ''
  return input.replace(/\r\n/g, '\n').trim().slice(0, MAX_REQUIREMENT_LENGTH)
}

/**
 * 错误信息脱敏：不把 Key / 本地绝对路径带进界面提示。
 * 同时压缩空白并截断，避免超长厂商错误把页面撑爆。
 */
export function sanitizeErrorMessage(input: unknown): string {
  const source =
    input instanceof Error
      ? input.message
      : typeof input === 'string'
        ? input
        : isRecord(input) && typeof input.message === 'string'
          ? input.message
          : ''
  if (!source) return ''
  let text = source
    // API Key / Bearer / 查询参数里的凭据
    .replace(/\bsk-[A-Za-z0-9_-]{4,}\b/g, 'sk-***')
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]{6,}/gi, '$1***')
    .replace(/\b((?:api[_-]?key|authorization|token)["'\s:=]+)[^\s"',;]{4,}/gi, '$1***')
    .replace(/([?&](?:api[_-]?key|key|token)=)[^&\s]+/gi, '$1***')
    // 本地绝对路径（Windows 盘符 / UNC / Unix）
    .replace(/\b[A-Za-z]:\\[^\s"'，。；、）)\]]+/g, '<本地路径>')
    .replace(/\\\\[^\s"'，。；、]+/g, '<本地路径>')
    .replace(/(?<![\w:/])\/(?:[^\s/]+\/)+[^\s"',;）)]*/g, '<本地路径>')
  text = text.replace(/\s+/g, ' ').trim()
  if (text.length > MAX_SAFE_ERROR_LENGTH) text = text.slice(0, MAX_SAFE_ERROR_LENGTH) + '…'
  return text
}

/** 从任意错误值里取出可读信息（不脱敏，供分类内部使用） */
export function rawErrorMessage(input: unknown): string {
  if (typeof input === 'string') return input
  if (input instanceof Error) return input.message
  if (isRecord(input)) {
    if (typeof input.message === 'string') return input.message
    if (typeof input.data === 'string') return input.data
  }
  return ''
}

