# CordClean v0.17.0 发布说明

> 发布日期：2026-12-14  
> 主题：**自动派生项目基线 + `docs:check` 覆盖提示词 / 工坊上下文**  
> 背景：v0.16.0 做了一轮人工基线同步，但 `projectBaseline`、提示词中的版本/计数仍是手写字符串，后续迭代容易再次漂移。本轮把“项目自我描述”放进自动生成链路，并让文档检查真正覆盖提示词与工坊上下文。

## 一、自动派生项目基线

### 1. `pnpm facts` 新增稳定产物

`scripts/collect-facts.ts` 在写 `docs/project-facts.json` 的同时生成：

`packages/shared/src/project-baseline.generated.json`

内容（不含 generatedAt/commit，避免无意义 churn）：

```json
{
  "schemaVersion": 1,
  "asOf": "v0.17.0",
  "version": "0.17.0",
  "generatedBy": "pnpm facts",
  "source": "docs/project-facts.json",
  "facts": {
    "plugins": 12,
    "defaultEnabledPlugins": 8,
    "activePlugins": 8,
    "tasks": 38,
    "rpcMethods": 82,
    "ruleCategories": 37,
    "rules": 395,
    "testFiles": 140,
    "testCases": 1155
  },
  "promptContracts": { "aiAdvisor": 5, "workshopContextSchema": 5 },
  "capabilities": {
    "pluginApiVersion": 2,
    "ruleSchemaVersion": 2,
    "nativeRuntime": "in-process",
    "runtimeGuard": { "scope": "legacy-worker", "enforced": ["fs", "network", "subprocess"], "osSandbox": false, "nativeWorkerFirst": false },
    "staticContract": { "coversAllServerScripts": true, "isSandbox": false },
    "testkit": { "command": "pnpm plugin:test", "executesPluginCode": false, "installsDependencies": false, "isSandbox": false },
    "incrementalWalkIndex": { "scope": "rule-pack", "persistent": false, "maxDirectories": 4096 },
    "shellSelfHosted": true,
    "clientNavMetadata": true,
    "signatureMarket": false
  }
}
```

同时修复 facts 的 `plugins.defaultEnabled` / `plugins.ids` 来源：改为读取 `scripts/plugins/builtin-plugins.json`（内置清单唯一生成源），不再因 `manifest.ts` 格式变化误算为 `0 / []`。

### 2. 共享访问器 `packages/shared/src/project-baseline.ts`

导出：

- `PROJECT_BASELINE`（冻结对象，含 `asOf/version/facts/promptContracts/capabilities`）；
- `PROJECT_BASELINE_AS_OF`；
- `formatProjectBaselineSummary()`（一行事实摘要）；
- 类型 `ProjectBaseline` / `ProjectBaselineFacts` / `ProjectBaselineCapabilities`。

`@cordclean/shared` 的 index 已导出；SDK 知识分块/类型基线随 `pnpm sdk:generate` 更新。

## 二、提示词与工坊上下文改为动态读取

- **AI 清理顾问** `packages/plugins/ai/src/profile.ts`：
  - 导出 `AI_ADVISOR_PROMPT_CONTRACT_VERSION = 5`；
  - `DEFAULT_SYSTEM_PROMPT` 首行改为 `提示词契约版本：${AI_ADVISOR_PROMPT_CONTRACT_VERSION}`，并注入 `PROJECT_BASELINE.asOf` 与 `CURRENT_RULE_SCHEMA_VERSION`；
  - 规则契约中的 schema 版本也由 `CURRENT_RULE_SCHEMA_VERSION` 插值，不再手写“2”。
- **AI 插件工坊**：
  - `packages/plugins/ai-workshop/src/contract.ts`：`WORKSHOP_CONTEXT_SCHEMA_VERSION = 5`；`WorkshopContextSnapshot.projectBaseline` 新增 `facts: ProjectBaselineFacts`；`asOf`、`facts`、`focus`、completed 的事实摘要、boundaries 全部由 `PROJECT_BASELINE` 派生；不再写死当前版本/计数/过期轮次；
  - `packages/plugins/ai/src/draft.ts`：`PLUGIN_SYSTEM_PROMPT` 注入 `【项目基线（自动派生）】` 段（版本、facts 计数、规则 schema），并明确 `pnpm plugin:test`、全包静态契约、legacy worker 守卫、`native Cordis` 包插件仍未 Worker 化/非 OS 沙箱；示例 engines 改为通用 `>=0.6.0 <1.0.0`；
  - `packages/plugins/ai-workshop/src/index.ts`：工程规划 prompt 的项目基线段落由 `PROJECT_BASELINE` 生成（版本、插件/任务/RPC/规则/测试计数）；
  - `packages/shared/src/ai-workshop.ts` 的 profile 指引已包含 testkit 与 native 边界；`AiWorkshopSettingsDrawer.vue` 文案同步。
- 变更流程变成：改版本/源码 → `pnpm facts`（重算 facts + 派生基线）→ `pnpm sdk:generate`（共享契约变化后）→ `pnpm docs:check`。

## 三、`docs:check` 覆盖提示词 / 工坊上下文（16 个检查文件）

`scripts/check-docs.mjs` 新增检查：

1. **派生基线一致性**：`project-baseline.generated.json` 的 `version` = facts.version = package.json.version；`asOf = v${version}`；`facts` 九项计数逐项等于 `docs/project-facts.json`；`sdk/generated/meta.json.projectVersion` 等于当前版本（忘了 `sdk:generate` 会失败）；能力开关与当前真实边界一致（`runtimeGuard.scope=legacy-worker`、`osSandbox=false`、`nativeWorkerFirst=false`、testkit/staticContract 非沙箱等）；
2. **提示词契约版本**：`AI_ADVISOR_PROMPT_CONTRACT_VERSION` 与派生基线 `promptContracts.aiAdvisor` 一致；`docs/ai-prompts.md` 必须写 `提示词契约版本：${当前版本号}` 且不得出现其他旧契约版本；`WORKSHOP_CONTEXT_SCHEMA_VERSION` 与基线一致；
3. **提示词/工坊源文件必须引用自动基线**：
   - `profile.ts` 必须使用 `PROJECT_BASELINE.asOf` 与 `CURRENT_RULE_SCHEMA_VERSION`，含规则校验契约；
   - `draft.ts` 必须从 `PROJECT_BASELINE` 派生基线；
   - `contract.ts` 必须 `asOf: PROJECT_BASELINE.asOf`、`facts: PROJECT_BASELINE.facts`、`PROJECT_BASELINE.source`；
   - 工程规划 `index.ts` 必须引用 `PROJECT_BASELINE`；
4. **过期/硬编码拦截**：提示词/工坊源码禁止 `round46` / `第四十六轮` / `2026-11-30`，禁止硬编码 `asOf: 'v…' / 'round…'`，禁止提示词代码中硬编码当前版本号（注释不算）；
5. **边界关键词**：`draft.ts` / `contract.ts` 必须包含 `pnpm plugin:test`、`legacy worker`、`native Cordis` 与 `OS 沙箱/OS 级隔离` 声明；
6. **文档版本同步**：`docs/ai-prompts.md` 适用版本、README 当前版本、`docs/current-baseline.md`、`docs/benchmark.md` 当前版本引用、`docs/proposal-alignment.md` 当前版本行；`docs:ai-prompts` 须出现 `PROJECT_BASELINE`、`project-baseline.generated.json`、`WORKSHOP_CONTEXT_SCHEMA_VERSION`。

## 四、验证

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` | 12 插件 / 38 任务 / 82 RPC / 140 测试文件 / 1155 用例 / 395 规则；生成基线 JSON，`defaultEnabled=8`、`ids` 12 项 |
| `pnpm docs:check` | 通过（16 个检查文件）；含上述基线/提示词/工坊上下文检查 |
| AI / 工坊 / SDK / 模板定向回归（8 文件） | **98 个用例通过**（含 ai-hardening 33、ai-workshop-contract 23、ai-workshop-profile 3、ui-template-integrity 16 等） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 知识分块 / 82 RPC，项目版本 0.17.0） |
| `pnpm build` | 通过 |
| Electron E2E | 7 页面、临时 v2 插件侧边栏入口→iframe→禁用移除、扫描全链路通过；项目版本 0.17.0；无 JS 异常 |
| 全量串行测试 | **139 文件：1146 通过 / 5 平台跳过（合计 1151 个执行用例）** |
| `docs:check` 反向验证 | 临时把 derived baseline `asOf` 改为旧版 v0.16.0 → `docs:check` 退出码 1 并报具体文件；恢复后通过 16 个检查文件 |

## 五、兼容性与边界

- 本轮只改基线生成/提示词上下文/文档检查/测试/版本号；不改变插件运行时行为、清理安全链、RPC、设置或数据库；
- AI 顾问提示词契约版本从 4 升到 5（因加入动态基线/规则 schema 插值）；工坊上下文 schema 从 4 升到 5（新增 `projectBaseline.facts` 并改为动态派生）；
- `project-baseline.generated.json` 是生成物，不要手改；变更源码/版本后运行 `pnpm facts`；共享契约变更后运行 `pnpm sdk:generate`；
- v0.16.0 的安全边界不变：native Cordis 包插件仍进程内运行、静态契约不是沙箱；legacy worker 有 JS 层运行时守卫；native Worker-first + OS 隔离仍是下一阶段；签名包/插件市场不做。
