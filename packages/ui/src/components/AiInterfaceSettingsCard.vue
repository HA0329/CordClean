<script setup lang="ts">
import CcButton from './ui/CcButton.vue'
import CcInput from './ui/CcInput.vue'
import CcSelect from './ui/CcSelect.vue'
import AppIcon from './icons/AppIcon.vue'
import type { AiModelInfo } from '@cordclean/shared'
import { AI_INTERFACE_LIMITS } from '@cordclean/shared'

defineProps<{
  form: Record<string, any>
  shapes: ReadonlyArray<{ value: string; label: string; hint?: string }>
  efforts: ReadonlyArray<{ value: string; label: string }>
  jsonModes: ReadonlyArray<{ value: string; label: string }>
  modelOptions: ReadonlyArray<AiModelInfo>
  currentModel: AiModelInfo | undefined
  modelCapabilityHints: ReadonlyArray<{ tone: 'info' | 'warning' | 'success'; message: string }>
  manualModel: boolean
  showAdvanced: boolean
  saving: boolean
  formError: string
}>()

defineEmits<{
  'update:manualModel': [value: boolean]
  'update:showAdvanced': [value: boolean]
  save: []
  applyRecommendedBase: []
}>()
</script>

<template>
  <div class="cc-card">
    <div class="cc-card-title">
      <h3><AppIcon name="gear" /> 接口设置</h3>
      <div class="cc-actions">
        <CcButton size="small" text @click="$emit('update:showAdvanced', !showAdvanced)">
          {{ showAdvanced ? '收起高级参数' : '高级参数（extraBody / extraHeaders）' }}
        </CcButton>
      </div>
    </div>

    <el-form label-position="top" class="setting-form">
      <el-form-item label="接口形态">
        <CcSelect v-model="form.apiShape" style="width: 100%">
          <el-option v-for="item in shapes" :key="item.value" :label="item.label" :value="item.value">
            <span>{{ item.label }}</span>
            <span class="option-hint">{{ item.hint }}</span>
          </el-option>
        </CcSelect>
      </el-form-item>

      <el-form-item>
        <template #label>
          <span>接口地址 baseUrl</span>
          <CcButton text size="small" class="inline-btn" @click="$emit('applyRecommendedBase')">填入推荐地址</CcButton>
        </template>
        <CcInput v-model="form.baseUrl" placeholder="https://api.deepseek.com" />
      </el-form-item>

      <el-form-item label="模型" id="ai-model">
        <CcInput v-if="manualModel" v-model="form.model" placeholder="直接输入模型名，例如 deepseek-flash" />
        <CcSelect
          v-else
          v-model="form.model"
          filterable
          allow-create
          default-first-option
          style="width: 100%"
          placeholder="选择或直接输入模型名（回车确认）"
        >
          <el-option v-for="model in modelOptions" :key="model.id" :label="model.id" :value="model.id">
            <span>{{ model.id }}</span>
            <span class="option-hint">
              {{ model.name ?? '' }}
              <template v-if="model.contextWindow">· {{ Math.round(model.contextWindow / 1000) }}k</template>
            </span>
          </el-option>
          <el-option
            v-if="form.model && !modelOptions.some((model) => model.id === form.model)"
            :key="`manual:${form.model}`"
            :label="form.model"
            :value="form.model"
          />
        </CcSelect>
        <div class="cc-hint">
        候选来自当前接口；「获取模型」失败时可重试或手动输入模型名。默认使用 <code>deepseek-flash</code>（DeepSeek V4.1 Flash，1M 上下文 / 393K 输出，支持文本与图片）；<code>deepseek-v4.1-flash</code> 等常见写法会自动归一化。
          <CcButton text size="small" @click="$emit('update:manualModel', !manualModel)">
            {{ manualModel ? '从候选列表选择' : '手动输入模型名' }}
          </CcButton>
        </div>
        <div v-if="!manualModel && form.model && modelOptions.length" class="cc-hint">
          <template v-if="currentModel">
            当前模型版本：{{ currentModel.name || '官方未提供显示名' }}
            <template v-if="currentModel.contextWindow">· 上下文 {{ Math.round(currentModel.contextWindow / 1000) }}k</template>
          </template>
          <template v-else>自定义模型名（官方 /models 未返回该 ID），会原样发送给接口。</template>
        </div>
        <el-alert
          v-for="(hint, index) in modelCapabilityHints"
          :key="`${form.model}:${index}`"
          :type="hint.tone"
          :closable="false"
          show-icon
          class="model-capability-hint"
          :title="hint.message"
        />
      </el-form-item>

      <el-form-item label="推理等级">
        <CcSelect v-model="form.effort" style="width: 100%">
          <el-option v-for="item in efforts" :key="item.value" :label="item.label" :value="item.value" />
        </CcSelect>
      </el-form-item>

      <el-form-item label="JSON 输出">
        <CcSelect v-model="form.jsonMode" style="width: 100%">
          <el-option v-for="item in jsonModes" :key="item.value" :label="item.label" :value="item.value" />
        </CcSelect>
      </el-form-item>

      <el-form-item label="最大输入 token 预算" id="ai-max-input-tokens">
        <el-input-number v-model="form.maxInputTokens" :min="AI_INTERFACE_LIMITS.maxInputTokens.min" :max="AI_INTERFACE_LIMITS.maxInputTokens.max" :step="65536" :step-strictly="false" style="width: 100%" />
        <div class="cc-hint">控制发送给模型的文本提示词与上下文预算（可设 131,072–4,194,304，默认 262,144）；截图按图片输入处理，视觉 token 由模型侧计算；实际仍受模型上下文窗口限制。</div>
      </el-form-item>
      <el-form-item label="最大输出 token（含推理 token）" id="ai-max-tokens">
        <el-input-number v-model="form.maxTokens" :min="AI_INTERFACE_LIMITS.maxTokens.min" :max="AI_INTERFACE_LIMITS.maxTokens.max" :step="65536" :step-strictly="false" style="width: 100%" />
        <div class="cc-hint">可设 131,072–1,048,576（默认 131,072），面向未来更强模型；模型实际输出上限较低时会自动按模型能力收敛（V4.1 Flash 上限 393,216）。</div>
      </el-form-item>

      <el-form-item label="超时（毫秒）" id="ai-timeout">
        <el-input-number v-model="form.timeoutMs" :min="AI_INTERFACE_LIMITS.timeoutMs.min" :max="AI_INTERFACE_LIMITS.timeoutMs.max" :step="5000" style="width: 100%" />
        <div class="cc-hint">10,000–1,800,000 毫秒（默认 300,000；工坊默认 600,000），面向更强/更慢模型。</div>
      </el-form-item>

      <el-form-item label="作为规则评估器">
        <el-switch v-model="form.asEvaluator" />
        <div class="cc-hint">开启后扫描时用 AI 判断规则风险与默认勾选；AI 漏答的规则不会默认勾选，整体请求失败时回退内置启发式。关闭则始终使用内置启发式</div>
      </el-form-item>
      <el-form-item label="API Key" id="ai-api-key">
        <CcInput v-model="form.apiKey" type="password" show-password placeholder="留空则读取环境变量 DEEPSEEK_API_KEY" />
      </el-form-item>

      <el-form-item label="自定义补充提示词（可选）" id="ai-system-prompt">
        <CcInput
          v-model="form.systemPrompt"
          type="textarea"
          :rows="4"
          maxlength="20000"
          show-word-limit
          spellcheck="false"
          placeholder="例如：优先关注开发工具缓存；建议标题用更精炼的中文；先解释判断依据再给建议"
        />
        <div class="cc-hint">
          会追加到内置安全基线和 JSON 输出契约之后，只影响关注重点、领域知识和表达偏好；不能覆盖安全规则、授予删除权限或绕过输出契约。修改后点击「保存并热重载」生效。
        </div>
        <CcButton text size="small" :disabled="!form.systemPrompt" @click="form.systemPrompt = ''">清空自定义提示词</CcButton>
      </el-form-item>
    </el-form>

    <div v-if="showAdvanced" class="advanced">
      <div class="advanced-item">
        <label>额外请求体 extraBody（深合并，优先级最高）</label>
        <CcInput v-model="form.extraBody" type="textarea" :rows="4" spellcheck="false" placeholder='例如 {"top_p": 0.95, "thinking": {"type": "disabled"}}' />
        <div class="cc-hint">厂商以后新增参数（新的推理字段、工具、缓存策略等）时，直接写在这里即可，不需要升级插件。</div>
      </div>
      <div class="advanced-item">
        <label>额外请求头 extraHeaders</label>
        <CcInput v-model="form.extraHeaders" type="textarea" :rows="3" spellcheck="false" placeholder='例如 {"x-api-key": "...", "anthropic-beta": "..."}' />
      </div>
    </div>

    <p v-if="formError" class="error-text">{{ formError }}</p>

    <div class="cc-actions">
      <CcButton type="primary" :loading="saving" @click="$emit('save')">保存并热重载</CcButton>
      <span class="cc-faint">保存会写入插件配置并调用 Cordis 的 fiber.update 热重载；Key 只存在本机 config.json。</span>
    </div>
  </div>
</template>

<style scoped>
.setting-form { margin-top: 4px; }
.inline-btn { margin-left: 8px; }
.option-hint { margin-left: 8px; color: var(--cc-text-faint); font-size: 11px; }
.advanced { margin-top: 8px; display: flex; flex-direction: column; gap: 10px; }
.advanced-item label { display: block; margin-bottom: 4px; font-size: 12px; color: var(--cc-text-dim); }
</style>
