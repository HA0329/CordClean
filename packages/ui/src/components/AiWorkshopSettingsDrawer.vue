<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import CcInput from './ui/CcInput.vue'
import CcSelect from './ui/CcSelect.vue'
import { ref } from 'vue'
import { AI_INTERFACE_LIMITS } from '@cordclean/shared'

defineProps<{
  modelValue: boolean
  config: Record<string, any>
  available: boolean
  savingConfig: boolean
  statusLoading: boolean
  enabling: boolean
  modelsLoading: boolean
  keySourceLabel: string
  modelOptions: ReadonlyArray<{ id: string; name?: string }>
  tokenCapacityHint: string
  shapes: ReadonlyArray<{ value: string; label: string }>
}>()

defineEmits<{
  'update:modelValue': [value: boolean]
  save: []
  refresh: []
  enable: []
  loadModels: []
}>()

const showAdvanced = ref(false)
</script>

<template>
  <el-drawer
    :model-value="modelValue"
    title="接口设置（工坊独立）"
    size="560px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <p class="cc-hint" style="margin-top: 0">
      这些配置保存在插件 <code>ai-workshop</code> 的 config 中，与「AI 建议」页的 AI 接口配置完全独立。
    </p>
    <el-form label-position="top" class="setting-form">
      <div class="form-section-title">连接与凭据</div>
      <el-form-item label="接口形态">
        <CcSelect v-model="config.apiShape" style="width: 100%">
          <el-option v-for="item in shapes" :key="item.value" :label="item.label" :value="item.value" />
        </CcSelect>
      </el-form-item>
      <el-form-item>
        <template #label>
          <span>接口地址 baseUrl</span>
          <CcButton text size="small" class="inline-btn" @click="config.baseUrl = 'https://api.deepseek.com'">填入推荐地址</CcButton>
        </template>
        <CcInput v-model="config.baseUrl" placeholder="https://api.deepseek.com" />
      </el-form-item>
      <el-form-item label="API Key">
        <CcInput v-model="config.apiKey" type="password" show-password placeholder="留空则读取环境变量 DEEPSEEK_API_KEY / OPENAI_API_KEY" />
        <div class="cc-hint">当前 Key 来源：{{ keySourceLabel }}</div>
      </el-form-item>
      <el-form-item>
        <template #label>
          <span>模型</span>
          <CcButton
            text
            size="small"
            class="inline-btn"
            :loading="modelsLoading"
            :disabled="!available || modelsLoading"
            :title="!available ? '工坊插件未启用，先启用插件' : ''"
            @click="$emit('loadModels')"
          >
            获取模型
          </CcButton>
        </template>
        <CcSelect v-model="config.model" filterable allow-create default-first-option style="width: 100%" placeholder="选择或输入模型名">
          <el-option v-for="item in modelOptions" :key="item.id" :label="item.id" :value="item.id">
            <span>{{ item.id }}</span>
            <span v-if="item.name" class="option-hint">{{ item.name }}</span>
          </el-option>
        </CcSelect>
        <div class="cc-hint">生成长代码建议 <code>deepseek-flash</code>（DeepSeek V4.1 Flash，1M 上下文）；生成插件导出 <code>Config</code> 时可在插件页配置默认值。</div>
      </el-form-item>
      <div class="form-section-title">生成参数</div>
      <div class="config-grid">
        <el-form-item label="思考等级">
          <CcSelect v-model="config.reasoningEffort" style="width: 100%">
            <el-option label="auto（不干预）" value="auto" />
            <el-option label="off（关闭思考）" value="off" />
            <el-option label="low（低）" value="low" />
            <el-option label="medium（中）" value="medium" />
            <el-option label="high（高）" value="high" />
            <el-option label="max（最高）" value="max" />
          </CcSelect>
        </el-form-item>
        <el-form-item label="JSON 输出">
          <CcSelect v-model="config.jsonMode" style="width: 100%">
            <el-option label="auto（接口支持时）" value="auto" />
            <el-option label="on（开启）" value="on" />
            <el-option label="off（关闭）" value="off" />
          </CcSelect>
        </el-form-item>
        <el-form-item label="最大输入 token 预算">
          <el-input-number v-model="config.maxInputTokens" :min="AI_INTERFACE_LIMITS.maxInputTokens.min" :max="AI_INTERFACE_LIMITS.maxInputTokens.max" :step="65536" style="width: 100%" />
          <div class="cc-hint">需求、项目契约与上下文的输入预算（可设 131,072–4,194,304，默认 262,144）；超出时明确报错，不静默截断需求。</div>
        </el-form-item>
        <el-form-item label="最大输出 token">
          <el-input-number v-model="config.maxTokens" :min="AI_INTERFACE_LIMITS.maxTokens.min" :max="AI_INTERFACE_LIMITS.maxTokens.max" :step="65536" style="width: 100%" />
          <div class="cc-hint">可设 131,072–1,048,576（默认 131,072）；实际受模型输出上限约束（V4.1 Flash 上限 393,216）。</div>
        </el-form-item>
        <p class="cc-hint">{{ tokenCapacityHint }}</p>
        <el-form-item label="失败重试">
          <el-input-number v-model="config.retries" :min="AI_INTERFACE_LIMITS.retries.min" :max="AI_INTERFACE_LIMITS.retries.max" style="width: 100%" />
        </el-form-item>
        <el-form-item label="超时（毫秒）">
          <el-input-number v-model="config.timeoutMs" :min="AI_INTERFACE_LIMITS.timeoutMs.min" :max="AI_INTERFACE_LIMITS.timeoutMs.max" :step="10000" style="width: 100%" />
          <div class="cc-hint">10,000–1,800,000 毫秒（默认 600,000）；复杂插件生成建议 600,000–1,200,000。</div>
        </el-form-item>
        <el-form-item label="温度">
          <el-input-number v-model="config.temperature" :min="-1" :max="2" :step="0.1" style="width: 100%" />
        </el-form-item>
      </div>
      <div class="form-section-title">提示词与高级参数</div>
      <el-form-item label="自定义补充提示词（可选）">
        <CcInput
          v-model="config.systemPrompt"
          type="textarea"
          :rows="4"
          maxlength="20000"
          show-word-limit
          spellcheck="false"
          placeholder="例如：需要页面时在 client/index.html 内做页面级左侧导航；代码风格简洁；优先零依赖"
        />
        <div class="cc-hint">
          会追加到工坊工程规划与生成提示词的安全基线和插件包契约之后，只影响领域知识、编码偏好与交互布局；不能覆盖安全规则、扩大权限或修改宿主核心导航。带独立页面的插件会自动出现在宿主左侧「插件页面」分组（可用 client.nav 设置入口标题/图标/排序）。生成后可用 pnpm plugin:test &lt;插件包目录&gt; 做静态自检与暂存演练（不执行代码、不安装依赖）；原生插件仍在宿主进程内运行，静态检查不等于 OS 沙箱。修改后点击「保存接口设置」生效。
        </div>
        <CcButton text size="small" :disabled="!config.systemPrompt" @click="config.systemPrompt = ''">清空自定义提示词</CcButton>
      </el-form-item>
      <el-form-item>
        <CcButton text size="small" @click="showAdvanced = !showAdvanced">
          {{ showAdvanced ? '收起高级参数' : '高级参数（路径 / extraBody / extraHeaders）' }}
        </CcButton>
      </el-form-item>
      <template v-if="showAdvanced">
        <el-form-item label="聊天路径 chatPath（可空）">
          <CcInput v-model="config.chatPath" placeholder="留空按接口形态取默认值" />
        </el-form-item>
        <el-form-item label="模型列表路径 modelsPath">
          <CcInput v-model="config.modelsPath" placeholder="/models" />
        </el-form-item>
        <el-form-item label="模型列表完整 URL modelsUrl（可空）">
          <CcInput v-model="config.modelsUrl" placeholder="便于代理/反代场景" />
        </el-form-item>
        <el-form-item label="额外请求体 extraBody（JSON 文本）">
          <CcInput v-model="config.extraBodyText" type="textarea" :rows="3" class="cc-mono" spellcheck="false" placeholder='例如 {"top_p":0.95,"thinking":{"type":"disabled"}}' />
        </el-form-item>
        <el-form-item label="额外请求头 extraHeaders（JSON 文本）">
          <CcInput v-model="config.extraHeadersText" type="textarea" :rows="2" class="cc-mono" spellcheck="false" placeholder='例如 {"X-Custom-Header":"value"}' />
        </el-form-item>
      </template>
    </el-form>
    <div class="workshop-actions">
      <CcButton
        type="primary"
        :loading="savingConfig"
        :disabled="!available || savingConfig"
        :title="available ? '' : '工坊插件未启用，先启用插件再保存设置'"
        @click="$emit('save')"
      >
        保存接口设置
      </CcButton>
      <CcButton :loading="statusLoading" @click="$emit('refresh')">刷新状态</CcButton>
      <CcButton v-if="!available" type="primary" plain :loading="enabling" @click="$emit('enable')">启用插件</CcButton>
      <span v-if="!available" class="gate-hint">插件未启用：保存按钮需要先启用插件</span>
    </div>
    <p class="cc-hint">配置保存在插件 <code>ai-workshop</code> 的 config 中，与「AI 建议」页的 AI 接口配置完全独立。</p>
  </el-drawer>
</template>

<style scoped>
.setting-form { margin-top: 4px; }
.form-section-title {
  margin: 10px 0 6px; padding-bottom: 4px; border-bottom: 0.5px solid var(--cc-border);
  font-size: 12px; font-weight: 500; color: var(--cc-text-dim);
}
.inline-btn { margin-left: 8px; }
.option-hint { margin-left: 8px; color: var(--cc-text-faint); font-size: 11px; }
.config-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.workshop-actions { display: flex; flex-wrap: wrap; gap: 7px; }
.gate-hint { color: var(--cc-warning); font-size: 12px; }
@media (max-width: 680px) { .config-grid { grid-template-columns: 1fr; } }
</style>
