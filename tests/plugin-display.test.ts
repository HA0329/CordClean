/**
 * bundle 展示元信息 v0.31.0：locale 回退、detail 安全读取、声明式 bundle 清单与内置 bundle。
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  PLUGIN_DISPLAY_DEFAULT_LOCALE,
  localeCandidates,
  normalizeLanguageTag,
  pickPluginLocale,
  resolvePluginBundle,
  validatePluginBundleManifest,
  validatePluginLocaleMeta,
} from '@cordclean/shared'
import { BUILTIN_BUNDLE, BUILTIN_MANIFEST, getBuiltinBundle, readPluginDisplayMeta } from '@cordclean/core'

const root = mkdtempSync(path.join(os.tmpdir(), 'cordclean-plugin-display-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function writePackage(name: string, files: Record<string, string>): string {
  const dir = path.join(root, name)
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(dir, relative)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, content, 'utf8')
  }
  return dir
}

describe('locale / 展示元数据纯函数', () => {
  it('规范化 BCP 47 标签并构造语言回退链', () => {
    expect(normalizeLanguageTag('zh_cn')).toBe('zh-CN')
    expect(normalizeLanguageTag('EN-us')).toBe('en-US')
    expect(normalizeLanguageTag('zh-hans-cn')).toBe('zh-Hans-CN')
    expect(normalizeLanguageTag('../zh-CN')).toBeUndefined()
    expect(localeCandidates('zh-Hans-CN')).toEqual(['zh-Hans-CN', 'zh-Hans', 'zh', 'en-US', 'en'])
    expect(localeCandidates('en-US')).toEqual(['en-US', 'en'])
  })

  it('pickPluginLocale 按请求链 → 默认语言 → 英文 → 任意项回退', () => {
    const locales = {
      'zh-CN': { title: '中文' },
      'en-US': { title: 'English' },
      ja: { title: '日本語' },
    }
    expect(pickPluginLocale(locales, 'zh-TW', 'zh-CN')?.key).toBe('zh-CN')
    expect(pickPluginLocale(locales, 'fr-FR', 'zh-CN')?.key).toBe('zh-CN')
    expect(pickPluginLocale({ 'en-US': { title: 'English' } }, 'fr-FR')?.key).toBe('en-US')
    expect(pickPluginLocale(locales, 'ja-JP')?.key).toBe('ja')
    expect(pickPluginLocale({}, 'zh-CN')).toBeUndefined()
  })

  it('locale meta 无效字段逐个丢弃，不拖垮其他字段', () => {
    const good = validatePluginLocaleMeta({ title: '标题', description: '描述', detail: 'docs/a.md' })
    expect(good.issues).toEqual([])
    expect(good.meta).toEqual({ title: '标题', description: '描述', detail: 'docs/a.md' })
    const bad = validatePluginLocaleMeta({ title: '', description: 123, detail: 'x'.repeat(300) })
    expect(bad.meta).toEqual({})
    expect(bad.issues.map((issue) => issue.code)).toEqual([
      'locale-title-invalid',
      'locale-description-invalid',
      'locale-detail-invalid',
    ])
    expect(validatePluginLocaleMeta(null).issues[0]?.code).toBe('locale-meta-invalid')
  })

  it('声明式 bundle 清单校验 id/图标/语言/成员去重', () => {
    const raw = JSON.parse(readFileSync(path.join(process.cwd(), 'bundles/official/bundle.json'), 'utf8'))
    const valid = validatePluginBundleManifest(raw)
    expect(valid.ok).toBe(true)
    expect(valid.manifest?.id).toBe('official')
    expect(valid.manifest?.plugins).toHaveLength(13)

    const duplicate = validatePluginBundleManifest({ ...raw, plugins: ['ai', 'ai'] })
    expect(duplicate.ok).toBe(false)
    expect(duplicate.errors.join('；')).toContain('重复插件 id')
    expect(validatePluginBundleManifest({ ...raw, plugins: [] }).ok).toBe(false)
    expect(validatePluginBundleManifest({ ...raw, icon: '../evil.svg' }).ok).toBe(false)
    expect(validatePluginBundleManifest({ ...raw, unknown: true }).ok).toBe(false)
  })
})

describe('readPluginDisplayMeta（v2 插件包展示元信息）', () => {
  const manifest = {
    name: '默认标题',
    description: '默认描述',
    locale: 'zh-CN',
    detail: 'docs/FALLBACK.md',
  }

  function makeDisplayPackage(name: string, extra: Record<string, string> = {}): string {
    return writePackage(name, {
      'locale/zh-CN.json': JSON.stringify({ meta: { title: '中文标题', description: '中文描述', detail: 'docs/DETAIL.zh-CN.md' } }),
      'locale/en-US.json': JSON.stringify({ meta: { title: 'English title', description: 'English description', detail: 'docs/DETAIL.en-US.md' } }),
      'docs/DETAIL.zh-CN.md': '# 中文详情\n\n这是中文详情正文。',
      'docs/DETAIL.en-US.md': '# English detail\n\nThis is the English body.',
      'docs/FALLBACK.md': '# 备用详情',
      ...extra,
    })
  }

  it('按请求语言读取本地化标题/描述与 Markdown 详情，并列出可用语言', async () => {
    const dir = makeDisplayPackage('display-basic')
    const zh = await readPluginDisplayMeta(dir, manifest, { language: 'zh-CN' })
    expect(zh.locale).toBe('zh-CN')
    expect(zh.availableLocales).toEqual(['en-US', 'zh-CN'])
    expect(zh.title).toBe('中文标题')
    expect(zh.description).toBe('中文描述')
    expect(zh.detail).toEqual({
      language: 'zh-CN',
      source: 'docs/DETAIL.zh-CN.md',
      content: '# 中文详情\n\n这是中文详情正文。',
    })
    expect(zh.diagnostics).toEqual([])

    const en = await readPluginDisplayMeta(dir, manifest, { language: 'en-US' })
    expect(en.locale).toBe('en-US')
    expect(en.title).toBe('English title')
    expect(en.detail?.content).toContain('English body')
  })

  it('缺少请求语言时回退默认语言 / 英文 / 任意项；缺 locale 文件时回退 manifest', async () => {
    const dir = makeDisplayPackage('display-fallback')
    expect((await readPluginDisplayMeta(dir, manifest, { language: 'fr-FR' })).locale).toBe('zh-CN')
    const emptyDir = writePackage('display-no-locales', { 'dummy.txt': 'x' })
    const fallback = await readPluginDisplayMeta(emptyDir, { name: '仅有默认', description: '默认描述' }, { language: 'zh-CN' })
    expect(fallback.locale).toBe('zh-CN')
    expect(fallback.title).toBe('仅有默认')
    expect(fallback.description).toBe('默认描述')
    expect(fallback.availableLocales).toEqual([])
  })

  it('meta.detail 优先于 manifest.detail；缺失详情回退 manifest.detail', async () => {
    const dir = makeDisplayPackage('display-detail-fallback', {
      'locale/zh-CN.json': JSON.stringify({ meta: { title: '只有标题' } }),
    })
    const report = await readPluginDisplayMeta(dir, manifest, { language: 'zh-CN' })
    expect(report.detail?.source).toBe('docs/FALLBACK.md')
    expect(report.detail?.content).toBe('# 备用详情')
  })

  it('损坏 locale / 越界 detail / 缺失文件只产生诊断，不抛出且保留文字回退', async () => {
    const dir = makeDisplayPackage('display-damaged', {
      'locale/zh-CN.json': '{ not json',
      'locale/en-US.json': JSON.stringify({ meta: { title: 'EN', detail: '../outside.md' } }),
      'locale/ja.json': JSON.stringify({ meta: { title: '' } }),
    })
    const report = await readPluginDisplayMeta(dir, { ...manifest, detail: 'docs/missing.md' }, { language: 'zh-CN' })
    // zh-CN 文件损坏后回退到 en-US（title=EN），描述缺省时回到 manifest 描述。
    expect(report.title).toBe('EN')
    expect(report.description).toBe('默认描述')
    expect(report.detail).toBeUndefined()
    const codes = report.diagnostics.map((issue) => issue.code)
    expect(codes).toContain('plugin-locale-invalid-json')
    expect(codes).toContain('plugin-detail-invalid-path')
    expect(codes).toContain('plugin-detail-unavailable')
    expect(codes).toContain('locale-title-invalid')
  })
})

describe('内置官方 bundle（声明式清单 + locale/icon/detail）', () => {
  it('成员与内置插件清单完全一致，默认 zh-CN / 可解析 en-US', () => {
    expect(BUILTIN_BUNDLE.pluginIds).toEqual(BUILTIN_MANIFEST.map((plugin) => plugin.id))
    const zh = getBuiltinBundle('zh-CN')
    expect(zh.id).toBe('official')
    expect(zh.locale).toBe('zh-CN')
    expect(zh.title).toBe('CordClean 官方清理套件')
    expect(zh.iconDataUrl).toMatch(/^data:image\/svg\+xml;base64,/)
    expect(zh.detail?.language).toBe('zh-CN')
    expect(zh.detail?.content).toContain('声明式')
    const en = getBuiltinBundle('en-US')
    expect(en.locale).toBe('en-US')
    expect(en.title).toBe('CordClean official cleanup bundle')
    expect(en.detail?.content).toContain('Membership is declared')
    expect(resolvePluginBundle(BUILTIN_BUNDLE, 'zh-CN').pluginIds).toHaveLength(13)
    expect(PLUGIN_DISPLAY_DEFAULT_LOCALE).toBe('zh-CN')
  })
})
