<script setup lang="ts">
/**
 * 安全、无依赖的轻量 Markdown 阅读器（locale/detail 展示专用）。
 *
 * 只用模板渲染文本节点，不使用 v-html：接受的语法限定为标题、段落、列表、
 * 引用、代码围栏、行内代码与加粗；原始 HTML 会作为纯文本显示，绝不执行。
 */
import { computed } from 'vue'

const props = defineProps<{ content: string }>()

interface InlineToken {
  text: string
  code?: boolean
  bold?: boolean
}

type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; language: string; text: string }
  | { type: 'rule' }

function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  // 代码优先：代码片段内部不再解析加粗。
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__/g
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0
    if (start > cursor) tokens.push({ text: text.slice(cursor, start) })
    if (match[1] !== undefined) tokens.push({ text: match[1], code: true })
    else tokens.push({ text: match[2] ?? match[3] ?? '', bold: true })
    cursor = start + match[0].length
  }
  if (cursor < text.length) tokens.push({ text: text.slice(cursor) })
  return tokens.length ? tokens : [{ text }]
}

const blocks = computed<Block[]>(() => {
  const lines = props.content.replace(/\r\n/g, '\n').split('\n')
  const result: Block[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]!
    if (!line.trim()) {
      index += 1
      continue
    }
    const fence = line.match(/^```\s*([A-Za-z0-9_-]*)\s*$/)
    if (fence) {
      const code: string[] = []
      index += 1
      while (index < lines.length && !/^```\s*$/.test(lines[index]!)) {
        code.push(lines[index]!)
        index += 1
      }
      if (index < lines.length) index += 1
      result.push({ type: 'code', language: fence[1] ?? '', text: code.join('\n') })
      continue
    }
    const heading = line.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      // 详情页的弹窗标题已经展示标题；正文开头重复的一级标题不重复渲染。
      if (!(result.length === 0 && heading[1]!.length === 1)) {
        result.push({ type: 'heading', level: heading[1]!.length as 1 | 2 | 3 | 4, text: heading[2]!.trim() })
      }
      index += 1
      continue
    }
    if (/^---+$/.test(line.trim())) {
      result.push({ type: 'rule' })
      index += 1
      continue
    }
    const unordered = line.match(/^\s*[-*]\s+(.+)$/)
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/)
    if (unordered || ordered) {
      const isOrdered = Boolean(ordered)
      const items: string[] = []
      while (index < lines.length) {
        const match = isOrdered ? lines[index]!.match(/^\s*\d+[.)]\s+(.+)$/) : lines[index]!.match(/^\s*[-*]\s+(.+)$/)
        if (!match) break
        items.push(match[1]!)
        index += 1
      }
      result.push({ type: 'list', ordered: isOrdered, items })
      continue
    }
    const quote = line.match(/^>\s?(.*)$/)
    if (quote) {
      const quoted: string[] = [quote[1]!]
      index += 1
      while (index < lines.length && /^>\s?/.test(lines[index]!)) {
        quoted.push(lines[index]!.replace(/^>\s?/, ''))
        index += 1
      }
      result.push({ type: 'quote', text: quoted.join('\n') })
      continue
    }
    const paragraph: string[] = [line]
    index += 1
    while (index < lines.length) {
      const next = lines[index]!
      if (!next.trim() || /^(#{1,4})\s+/.test(next) || /^```/.test(next) || /^\s*[-*]\s+/.test(next) || /^\s*\d+[.)]\s+/.test(next) || /^>\s?/.test(next) || /^---+$/.test(next.trim())) break
      paragraph.push(next)
      index += 1
    }
    result.push({ type: 'paragraph', text: paragraph.join('\n') })
  }
  return result
})
</script>

<template>
  <div class="cc-detail-markdown" role="document">
    <template v-for="(block, index) in blocks" :key="index">
      <component
        :is="`h${Math.min(4, ('level' in block ? block.level : 1) + 1)}`"
        v-if="block.type === 'heading'"
        class="cc-detail-heading"
      >
        <template v-for="(token, tokenIndex) in parseInline(block.text)" :key="tokenIndex">
          <code v-if="token.code">{{ token.text }}</code>
          <strong v-else-if="token.bold">{{ token.text }}</strong>
          <template v-else>{{ token.text }}</template>
        </template>
      </component>
      <p v-else-if="block.type === 'paragraph'" class="cc-detail-paragraph">
        <template v-for="(token, tokenIndex) in parseInline(block.text)" :key="tokenIndex">
          <code v-if="token.code">{{ token.text }}</code>
          <strong v-else-if="token.bold">{{ token.text }}</strong>
          <template v-else>{{ token.text }}</template>
        </template>
      </p>
      <component
        :is="block.ordered ? 'ol' : 'ul'"
        v-else-if="block.type === 'list'"
        class="cc-detail-list"
      >
        <li v-for="(item, itemIndex) in block.items" :key="itemIndex">
          <template v-for="(token, tokenIndex) in parseInline(item)" :key="tokenIndex">
            <code v-if="token.code">{{ token.text }}</code>
            <strong v-else-if="token.bold">{{ token.text }}</strong>
            <template v-else>{{ token.text }}</template>
          </template>
        </li>
      </component>
      <blockquote v-else-if="block.type === 'quote'" class="cc-detail-quote">
        <template v-for="(token, tokenIndex) in parseInline(block.text)" :key="tokenIndex">
          <code v-if="token.code">{{ token.text }}</code>
          <strong v-else-if="token.bold">{{ token.text }}</strong>
          <template v-else>{{ token.text }}</template>
        </template>
      </blockquote>
      <pre v-else-if="block.type === 'code'" class="cc-detail-code"><code>{{ block.text }}</code></pre>
      <hr v-else-if="block.type === 'rule'" class="cc-detail-rule" />
    </template>
  </div>
</template>

<style scoped>
.cc-detail-markdown {
  color: var(--cc-text-dim);
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.cc-detail-markdown > :first-child {
  margin-top: 0;
}

.cc-detail-markdown > :last-child {
  margin-bottom: 0;
}

.cc-detail-heading {
  margin: 18px 0 8px;
  color: var(--cc-text);
  font-weight: 500;
  line-height: 1.4;
}

h2.cc-detail-heading {
  font-size: 17px;
}

h3.cc-detail-heading {
  font-size: 15px;
}

h4.cc-detail-heading {
  font-size: 13.5px;
}

.cc-detail-paragraph {
  margin: 0 0 10px;
  white-space: pre-line;
}

.cc-detail-list {
  margin: 0 0 12px;
  padding-left: 22px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.cc-detail-quote {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-left: 2px solid var(--cc-border-strong);
  border-radius: 0 var(--cc-radius-sm) var(--cc-radius-sm) 0;
  background: var(--cc-soft);
  white-space: pre-line;
}

.cc-detail-code {
  margin: 0 0 12px;
  padding: 12px;
  overflow: auto;
  border: 0.5px solid var(--cc-border);
  border-radius: var(--cc-radius-md);
  background: var(--cc-soft);
  color: var(--cc-text);
  font-family: var(--cc-font-mono);
  font-size: 12px;
  line-height: 1.65;
}

.cc-detail-code code,
.cc-detail-markdown :not(pre) > code {
  font-family: var(--cc-font-mono);
  font-size: 0.92em;
}

.cc-detail-markdown :not(pre) > code {
  padding: 1px 5px;
  border-radius: var(--cc-radius-xs);
  background: var(--cc-soft);
  color: var(--cc-text);
}

.cc-detail-rule {
  margin: 16px 0;
  border: 0;
  border-top: 0.5px solid var(--cc-border);
}
</style>
