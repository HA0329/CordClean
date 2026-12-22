/**
 * Vue 组件包装器回归：业务模板只使用 Cc* 包装器，Element 原语留在 components/ui/ 内。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const UI_SRC = path.resolve('packages/ui/src')
const UI_WRAPPERS = path.join(UI_SRC, 'components', 'ui')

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
const businessVueFiles = vueFiles.filter((file) => !file.startsWith(UI_WRAPPERS + path.sep))

const WRAPPERS = ['CcButton', 'CcInput', 'CcSelect', 'CcMenu', 'CcModal', 'CcTooltip'] as const
const DIRECT_TAGS = /<\/?el-(button|input|select|dialog|tooltip|dropdown)(?=[\s>])/g

function read(file: string): string {
  return readFileSync(file, 'utf8')
}

describe('Vue 组件包装器', () => {
  it('六类包装器存在且只包装 Element Plus 原语', () => {
    for (const name of WRAPPERS) {
      const file = path.join(UI_WRAPPERS, `${name}.vue`)
      const text = read(file)
      expect(text, name).toContain('defineOptions({ inheritAttrs: false })')
      expect(text, name).toContain('v-bind="$attrs"')
      expect(text, name).toContain(`data-cc-control=`)
      expect(text, name).toContain('<el-') // 原语只在包装器内部出现
    }
    expect(read(path.join(UI_WRAPPERS, 'CcButton.vue'))).toContain('<el-button')
    expect(read(path.join(UI_WRAPPERS, 'CcInput.vue'))).toContain('<el-input')
    expect(read(path.join(UI_WRAPPERS, 'CcSelect.vue'))).toContain('<el-select')
    expect(read(path.join(UI_WRAPPERS, 'CcModal.vue'))).toContain('<el-dialog')
    expect(read(path.join(UI_WRAPPERS, 'CcTooltip.vue'))).toContain('<el-tooltip')
    expect(read(path.join(UI_WRAPPERS, 'CcMenu.vue'))).toContain('<el-dropdown')
    expect(read(path.join(UI_WRAPPERS, 'CcMenu.vue'))).toContain('AppIcon')
  })

  it('业务模板不再直接使用 el-button/input/select/dialog/tooltip/dropdown', () => {
    const offenders: string[] = []
    for (const file of businessVueFiles) {
      const matches = [...read(file).matchAll(DIRECT_TAGS)]
      if (matches.length) offenders.push(`${path.relative(process.cwd(), file)}: ${matches.map((m) => m[0]).join(' ')}`)
    }
    expect(offenders, `以下模板仍直接使用 Element 原语：\n${offenders.join('\n')}`).toEqual([])
  })

  it('所有 Cc* 调用都有对应显式导入，且传递 v-model/插槽/属性', () => {
    const problems: string[] = []
    for (const file of businessVueFiles) {
      const text = read(file)
      for (const name of WRAPPERS) {
        if (!new RegExp(`<${name}(?=[\\s>])`).test(text)) continue
        if (!new RegExp(`import ${name} from ['"][^'"]+/${name}\\.vue['"]`).test(text)) {
          problems.push(`${path.relative(process.cwd(), file)} 使用 <${name}> 但缺少导入`)
        }
      }
    }
    expect(problems, problems.join('\n')).toEqual([])

    const button = read(path.join(UI_WRAPPERS, 'CcButton.vue'))
    expect(button).toContain(':loading="loading"')
    expect(button).toContain(':disabled="disabled"')
    expect(button).toContain('<slot />')
    const input = read(path.join(UI_WRAPPERS, 'CcInput.vue'))
    expect(input).toContain("emit('update:modelValue', value)")
    expect(input).toContain('v-for="(_, name) in $slots"')
    const select = read(path.join(UI_WRAPPERS, 'CcSelect.vue'))
    expect(select).toContain('defineModel<any>()')
    expect(select).toContain('<slot :name="name"')
    const modal = read(path.join(UI_WRAPPERS, 'CcModal.vue'))
    expect(modal).toContain('align-center')
    expect(modal).toContain(':append-to-body="appendToBody"')
    expect(modal).toContain('@update:model-value="emit(\'update:modelValue\', $event)"')
    expect(modal).toContain('v-for="(_, name) in $slots"')
    const tooltip = read(path.join(UI_WRAPPERS, 'CcTooltip.vue'))
    expect(tooltip).toContain(':disabled="disabled"')
    expect(tooltip).toContain(':content="content"')
  })

  it('设置卡片保持 R20、模式弹窗保持 R28，0.5px 发丝线由语义层定义', () => {
    const css = read(path.join(UI_SRC, 'styles.css'))
    expect(css).toMatch(/\.cc-card\s*\{[\s\S]*?border:\s*0\.5px solid var\(--cc-border\);[\s\S]*?border-radius:\s*var\(--cc-radius-xl\);/)
    expect(css).toMatch(/\.el-dialog\s*\{[\s\S]*?border:\s*0;[\s\S]*?border-radius:\s*var\(--cc-radius-panel\);[\s\S]*?box-shadow:\s*var\(--cc-elevation-prominent\);/)
    // 移动端不能再把卡片圆角降为 R16：R20 是各断点一致的卡片角色。
    expect(css).not.toMatch(/@media \(max-width: 560px\)[\s\S]*?\.cc-card\s*\{[^}]*border-radius:\s*var\(--cc-radius-lg\)/)
    expect(read(path.join(UI_WRAPPERS, 'CcModal.vue'))).toContain('alignCenter')
  })

  it('详情 Markdown 只做安全文本渲染，不使用 v-html', () => {
    const markdown = read(path.join(UI_WRAPPERS, 'DetailMarkdown.vue'))
    expect(markdown).toContain('parseInline')
    expect(markdown).toContain('role="document"')
    const template = markdown.slice(markdown.indexOf('<template>'), markdown.indexOf('</template>') + '</template>'.length)
    expect(template).not.toContain('v-html')
    expect(markdown).not.toContain('innerHTML')
  })

  it('具名 slot 由 UiSlotOutlet 渲染，并兼容旧 overviewCards 贡献', () => {
    const outlet = read(path.join(UI_SRC, 'components', 'UiSlotOutlet.vue'))
    expect(outlet).toContain("data-ui-slot=\"slot\"")
    expect(outlet).toContain('entry.contributions.slots')
    expect(outlet).toContain('entry.contributions.overviewCards')
    expect(outlet).toContain('a.order - b.order || a.seq - b.seq')
    expect(() => read(path.join(UI_SRC, 'components', 'PluginOverviewCards.vue'))).toThrow()
    const overview = read(path.join(UI_SRC, 'views', 'OverviewView.vue'))
    expect(overview).toContain('<UiSlotOutlet slot="overview.cards" />')
    expect(overview).toContain('<UiSlotOutlet slot="overview.banners" />')
    expect(overview).toContain('<UiSlotOutlet slot="overview.system" />')
    expect(overview).toContain('class="cc-grid cc-grid-4 overview-stats"')
    expect(overview).toContain('.overview-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); }')
    expect(overview).not.toContain('磁盘使用情况')
    expect(overview).not.toContain('overview-main-grid')
    expect(overview).not.toContain('<h3><AppIcon name="monitor" /> 系统信息</h3>')
    const plugins = read(path.join(UI_SRC, 'views', 'PluginsView.vue'))
    expect(plugins).toContain('<UiSlotOutlet slot="plugins.header" />')
    expect(plugins).toContain("item.slot.startsWith('overview.')")
  })

  it('UiSlotOutlet 支持 info 键值网格与增强仪表盘，运行时长本地每秒走时且后台暂停轮询', () => {
    const outlet = read(path.join(UI_SRC, 'components', 'UiSlotOutlet.vue'))
    const infoModel = read(path.join(UI_SRC, 'components', 'ui-info-model.ts'))
    const dashboard = read(path.join(UI_SRC, 'components', 'UiInfoDashboard.vue'))
    expect(infoModel).toContain('function asInfoRows')
    expect(infoModel).toContain('value.rows.slice(0, 24)')
    expect(infoModel).toContain('export function asInfoDashboard')
    expect(outlet).toContain("item.card.type === 'info'")
    expect(outlet).toContain('ui-slot-info-grid')
    expect(outlet).toContain('UiInfoDashboardView')
    expect(outlet).toContain("document.addEventListener('visibilitychange', onVisibilityChange)")
    expect(outlet).toContain('clockTimer = setInterval(')
    expect(outlet).toContain('1_000')
    expect(outlet).toContain('document.visibilityState === \'hidden\'')
    expect(dashboard).toContain('role="timer"')
    expect(dashboard).toContain('本机时钟每秒走时')
    expect(dashboard).toContain('sys-spark')
    expect(dashboard).toContain('role="meter"')
    expect(outlet).toContain("slot === 'overview.system'")
    expect(outlet).toContain("'monitor'")
  })
})
