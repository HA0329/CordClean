/**
 * 统一图标系统回归：16px 网格、Regular/Medium 双描边、symbol sprite、无散落内联 SVG。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ICON_ARTWORK,
  ICON_MEDIUM_STROKE,
  ICON_NAMES,
  ICON_REGULAR_STROKE,
  ICON_VIEW_BOX,
  iconStrokeWidth,
  iconSymbolId,
  isIconName,
  resolveIconName,
} from '../packages/ui/src/components/icons/artwork.ts'

const UI_SRC = path.resolve('packages/ui/src')
const ICONS_DIR = path.join(UI_SRC, 'components', 'icons')
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}]/u

function walk(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(full))
    else files.push(full)
  }
  return files
}

const vueFiles = walk(UI_SRC).filter((file) => file.endsWith('.vue'))
const sourceFiles = walk(UI_SRC).filter((file) => file.endsWith('.vue') || file.endsWith('.ts'))

describe('统一图标系统', () => {
  it('图标仓库采用 16px 网格与 Regular 1px / Medium 1.3px 两档描边', () => {
    expect(ICON_VIEW_BOX).toBe(16)
    expect(ICON_REGULAR_STROKE).toBe(1)
    expect(ICON_MEDIUM_STROKE).toBe(1.3)
    expect(iconStrokeWidth('regular')).toBe(1)
    expect(iconStrokeWidth('medium')).toBe(1.3)
    expect(iconSymbolId('home')).toBe('cc-icon-home-regular')
    expect(iconSymbolId('home', 'medium')).toBe('cc-icon-home-medium')
  })

  it('所有图标都有非空路径数据、唯一名称，且 names 覆盖布局/文件/状态语义', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length)
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(45)
    for (const name of ICON_NAMES) {
      const paths = ICON_ARTWORK[name]
      expect(paths.length, name).toBeGreaterThan(0)
      for (const d of paths) {
        expect(d.startsWith('M'), `${name}: ${d}`).toBe(true)
        expect(d.length, `${name}: ${d}`).toBeGreaterThan(3)
      }
    }
    for (const required of ['home', 'scan', 'shield', 'flask', 'rocket', 'trash', 'duplicates', 'chevron-down'] as const) {
      expect(ICON_NAMES).toContain(required)
    }
    expect(isIconName('home')).toBe(true)
    expect(isIconName('not-an-icon')).toBe(false)
  })

  it('任务图标兼容层能把历史 emoji 与内置图标名规范为 IconName', () => {
    expect(resolveIconName('link')).toBe('link')
    expect(resolveIconName('🔗')).toBe('link')
    expect(resolveIconName('🧪', 'broom')).toBe('flask')
    expect(resolveIconName('unknown-icon', 'puzzle')).toBe('puzzle')
    expect(resolveIconName(undefined, 'broom')).toBe('broom')
  })

  it('文档只安装一个隐藏 sprite，并为每个图标生成 regular/medium 两个 symbol', () => {
    const app = readFileSync(path.join(UI_SRC, 'App.vue'), 'utf8')
    expect(app).toContain("import IconSprite from './components/icons/IconSprite.vue'")
    expect(app).toContain('<IconSprite />')
    const sprite = readFileSync(path.join(ICONS_DIR, 'IconSprite.vue'), 'utf8')
    expect(sprite).toContain("const ICON_WEIGHTS: readonly IconWeight[] = ['regular', 'medium']")
    expect(sprite).toContain(':id="iconSymbolId(name, weight)"')
    expect(sprite).toContain('vector-effect="non-scaling-stroke"')
    expect(sprite).toContain('stroke-linecap="round"')
    expect(sprite).toContain('stroke="currentColor"')
    expect(sprite).toContain('position: absolute')
    const renderer = readFileSync(path.join(ICONS_DIR, 'AppIcon.vue'), 'utf8')
    expect(renderer).toContain('<use :href="href" />')
    expect(renderer).toContain('focusable="false"')
    expect(renderer).not.toContain('<path')
  })

  it('业务组件不再内联 SVG，也不再有旧 AreaIcon / SectionIcon 调用', () => {
    const inlineSvg = vueFiles
      .filter((file) => !file.startsWith(ICONS_DIR + path.sep))
      .filter((file) => readFileSync(file, 'utf8').includes('<svg'))
      .map((file) => path.relative(process.cwd(), file))
    expect(inlineSvg, `以下组件仍内联 SVG：${inlineSvg.join(', ')}`).toEqual([])

    const stale: string[] = []
    for (const file of sourceFiles) {
      const text = readFileSync(file, 'utf8')
      if (/<SectionIcon\b|<AreaIcon\b|components\/SectionIcon|components\/AreaIcon|section-icons\.ts/.test(text)) {
        stale.push(path.relative(process.cwd(), file))
      }
    }
    expect(stale, `仍引用旧图标组件：${stale.join(', ')}`).toEqual([])
  })

  it('UI 模板中不再使用 emoji 充当图标（兼容映射表除外）', () => {
    const offenders: string[] = []
    for (const file of sourceFiles) {
      if (file === path.join(ICONS_DIR, 'artwork.ts')) continue
      const text = readFileSync(file, 'utf8')
      if (EMOJI.test(text)) offenders.push(path.relative(process.cwd(), file))
    }
    expect(offenders, `仍含 emoji 的 UI 源码：${offenders.join(', ')}`).toEqual([])
  })
})
