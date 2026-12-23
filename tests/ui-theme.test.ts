/**
 * DSH 式视觉基础层回归：语义 token、圆角阶梯、发丝线、超级椭圆与无渐变规则。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const UI_SRC = path.resolve('packages/ui/src')
const styles = readFileSync(path.join(UI_SRC, 'styles.css'), 'utf8').replace(/\r\n/g, '\n')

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

describe('DSH 式视觉基础层', () => {
  it('使用中性偏蓝灰静态色板与 DeepSeek 蓝语义主色', () => {
    expect(styles).toContain('--cc-static-neutral-bluish')
    expect(styles).toContain('--cc-static-deepseek-500: rgb(54, 102, 212)')
    expect(styles).toContain('--cc-primary: var(--cc-static-deepseek-500)')
    expect(styles).toContain('--cc-static-deepseek-400: rgb(122, 170, 255)')
    expect(styles).toMatch(/html\.dark\s*\{[\s\S]*?--cc-primary: var\(--cc-static-deepseek-400\)/)
  })

  it('主按钮和警告纯文本按钮达到 WCAG AA 普通文字 4.5:1 对比度', () => {
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((channel) => {
        const value = channel / 255
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    const contrast = (a: number[], b: number[]) => {
      const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (light! + 0.05) / (dark! + 0.05)
    }
    expect(styles).toContain('--cc-warning: rgb(164, 94, 11)')
    expect(contrast([54, 102, 212], [255, 255, 255])).toBeGreaterThanOrEqual(4.5)
    expect(contrast([54, 102, 212], [237, 243, 254])).toBeGreaterThanOrEqual(4.5)
    expect(contrast([164, 94, 11], [254, 245, 231])).toBeGreaterThanOrEqual(4.5)
  })

  it('圆角采用 DSH 阶梯 4/8/12/16/20/28，并使用发丝线 + elevation', () => {
    for (const [name, value] of [
      ['xs', '4px'],
      ['sm', '8px'],
      ['md', '12px'],
      ['lg', '16px'],
      ['xl', '20px'],
      ['panel', '28px'],
    ] as const) {
      expect(styles).toContain(`--cc-radius-${name}: ${value};`)
    }
    expect(styles).toContain('0 0 0 0.5px var(--cc-elevation-stroke-color)')
    expect(styles).toContain('--cc-elevation-panel:')
    expect(styles).toContain('--cc-elevation-prominent:')
    expect(styles).toContain('--cc-elevation-soft:')
    expect(styles).toContain('border: 0;')
    expect(styles).toContain('backdrop-filter: var(--cc-menu-backdrop-filter)')
    expect(styles).toContain('--cc-menu-backdrop-filter: blur(40px) saturate(150%)')
    expect(styles).toContain('--cc-mask:')
    expect(styles).toContain('backdrop-filter: none')
  })

  it('支持 superellipse(1.5)，完整圆形/胶囊显式配对 round', () => {
    expect(styles).toContain('@supports (corner-shape: superellipse(1.5))')
    expect(styles).toContain('--cc-corner-shape: superellipse(1.5)')
    expect(styles).toContain('corner-shape: var(--cc-corner-shape)')
    expect(styles).toMatch(/\.cc-pill\s*\{[\s\S]*?corner-shape: round;/)
    expect(styles).toMatch(/::-webkit-scrollbar-thumb\s*\{[\s\S]*?corner-shape: round;/)
  })

  it('字体栈/字重对齐 DSH：系统 UI 字体、代码字体、功能样式字重不超过 500', () => {
    expect(styles).toContain("-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC'")
    expect(styles).toContain("'SF Mono', 'JetBrains Mono', 'Fira Code', Consolas")
    expect(styles).toContain('font-size: 14px')
    for (const file of [path.join(UI_SRC, 'styles.css'), ...vueFiles]) {
      const text = readFileSync(file, 'utf8')
      expect(text, `${path.relative(process.cwd(), file)} 仍有 >500 字重`).not.toMatch(
        /font-weight:\s*(?:5[1-9]\d|[6-9]\d\d|\d{4}|bold|bolder)\b/,
      )
    }
  })

  it('全局与组件样式不再用径向/线性渐变、彩色光晕或色值字面量', () => {
    expect(styles).not.toContain('radial-gradient')
    expect(styles).not.toContain('linear-gradient')
    for (const file of vueFiles) {
      const text = readFileSync(file, 'utf8')
      const relative = path.relative(process.cwd(), file)
      expect(text, `${relative} 仍有渐变`).not.toMatch(/radial-gradient|linear-gradient/)
      expect(text, `${relative} 仍有硬编码颜色`).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    }
  })

  it('Element Plus 通过语义层适配，而非散落覆盖默认蓝色', () => {
    expect(styles).toContain('--el-color-primary: var(--cc-primary)')
    expect(styles).toContain('--el-font-family: var(--cc-font-sans)')
    expect(styles).toContain('--el-border-radius-base: var(--cc-radius-md)')
    expect(styles).toMatch(/\.el-button\s*\{[\s\S]*?height: 36px;/)
    expect(styles).toMatch(/\.el-button--small\s*\{[\s\S]*?height: 28px;/)
    expect(styles).toMatch(/\.el-dialog\s*\{[\s\S]*?border-radius: var\(--cc-radius-panel\);/)
    expect(styles).toContain('border-radius: 999px;\n  corner-shape: round;')
  })
})
