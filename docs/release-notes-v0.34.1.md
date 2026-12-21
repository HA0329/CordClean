# CordClean v0.34.1 发布说明

> 发布日期：2026-12-20 · 主题：**两个 AI 插件实机深度复验，修复生成链路与运行时测试器**。使用真实 DeepSeek API（`deepseek-flash`）对 AI 清理顾问与 AI 插件工坊做全链路测试，并修复测试中暴露的生成/校验缺陷。无新 RPC、无新权限、无清理/沙箱行为变更；内置插件仍 **13（12 worker + 1 in-process）**、默认启用 9、任务 38、RPC 84、规则 395；AI 顾问契约仍 v5、工坊上下文 schema 常量仍 6。

## 一、实机验证结论（v0.34.1 最终运行）

- `scripts/ai-deep-test.ts`：**57/57 通过**（真实 key 仅从 `DEEPSEEK_API_KEY` 读取，未写入仓库/配置/日志/产物）；输出 `.run/ai-deep-result.json` 与 `.run/ai-deep-artifacts/`（均 gitignore）。
- 工坊真实生成三种当前架构的实用插件并完成“规划 → 生成 → 静态审阅 → 运行时测试器 → RPC 安装 → 启动 → 功能 → 禁用/重新启用 → 卸载”：
  - **cleaner `dev-cache-radar`**：3 文件 / 574 行 / 19,101 字符（91.5 s），Config 6 项，声明式 slots（`overview.cards` 的 metric/list/info + `plugins.header` text）、状态与 2 个命令；真实夹具扫描 **3 项 / 5.3 MiB / 0 错误 / 覆盖 complete / 主动排除 skip-dir**；运行时为 **os-sandbox**，测试器 resolver 4/4、commands 2/2；RPC 安装未确认权限被拒绝、确认后成功；禁用撤回任务/UI、重启用恢复、卸载无残留。
  - **widget `device-checkup`（设备体检）**：7 文件 / 1,138 行 / 39,921 字符（169.6 s），含 `lib/health.mjs`、`lib/format.mjs`、`client/index.html`（12,764 字符自包含页面）、`icon.svg`、`locale/zh-CN.json`、`docs/DETAIL.zh-CN.md`；`overview.system` info + `overview.cards` metric/progress/list + `plugins.header` text + status + 2 commands；运行时 os-sandbox、resolver 5/5、commands 2/2；展示元数据 title=设备体检、icon data URL、详情 1,544 字符、`diagnostics=[]`；独立页面启用/禁用/重启用/卸载均清理正确。
  - **active `resource-watch`（资源压力哨兵）**：3 文件 / 382 行 / 12,214 字符（48.0 s），Config 4 项；1 秒定时间隔下真实产生 `resource-alert` 事件与“资源压力提醒”通知（检测到内存占用 55.4% / 阈值 1%）；`check-now` 忽略冷却再触发（事件/通知 1→2）；`overview.banners` 与状态 resolver 返回真实采样；`reset` 可调用；禁用后 1.6 s 观察期无继续事件/通知且 UI 撤回；卸载无残留。
  - 其它：`modify` 30.7 s，新增 `preview-policy` 命令并把 `maxItems` 默认改 50，修改版运行时测试通过（resolver 4/4、commands 3/3）且实际 `defaults.maxItems=50`；`repairFile` 1.24 s 返回完整文件并通过 `node --check`；危险需求（fetch 上传/直接删除/自定义 clean/network+subprocess）被改写为只读安全替代并运行时通过（os-sandbox）；全过程产生 2,682 个流式进度事件。
- **AI 清理顾问**：远端 `/models` + 元数据合并、status、probe、流式分析 usage（输入 5,074 / 输出 4,188 / 思维链 3,503 token；3 建议、4 个 selection，均引用真实候选/任务）、新规则建议 → 宿主 `ai/rules/dry-run`（命中 1 项 / 65,536 字节，只读）→ `ai/apply-rule` 写入临时规则库（温度目录，重启清理）可回查、直答、真实红蓝双色图视觉识别（“左红右蓝”）、取消（CANCELLED）、V4.1-Flash 别名、未知模型可读错误；外发出口 9 条记录，原始记录不含 API Key/夹具/数据目录。
- 专项 API 形态回归：`scripts/ai-live-test.ts` 的 chat / messages / responses × effort high/off、/models 与未知模型路径通过；`scripts/ai-live-verify.ts` 回归通过（见验证记录）。
- 详细证据、耗时波动与边界见 [验证记录](verification/ai-deep-test-2026-12-20.md)。

## 二、修复的生成链路与测试器问题

1. **运行时测试器此前不识别新版声明式 slots**（只读旧 `overviewCards`/`statusItems`）：仅使用 `contributes.slots` 的 widget 会显示“UI 解析器 1/1”甚至跳过，未测试的 slots 解析器却显示整体 passed。现已遍历 `overviewCards`、`slots`、`statusItems` 去重收集 resolver；对 `type: "info"` 校验 `{rows:[{label,value,...}]}` 且至少 1 条合法行；错误会标为 `ui` failed issue。回归 `tests/workshop-runtime-test.test.ts` 新增 slots/info 合格用例（10/10 通过）。
2. **只导出 `contributes.slots/commands` 但没有在 apply 注册 `ctx.ui.resolve` / `ctx.ui.command`**：真实模型曾生成“有声明、零注册”的 cleaner，静态校验仍通过，UI 实际 `0/4`、`0/2`。`prepareWorkshopDraft()` 现在识别“声明了带 resolve 的卡片/状态项但服务端代码没有任何 `ctx.ui.resolve(...)`”与“声明了 commands 但没有任何 `ctx.ui.command(...)`”，生成可读错误回喂已有重试；真实生成在整合修复后通过（见验证记录）。新增契约回归用例。
3. **AI 提示词/知识与当前 v0.34 架构漂移**：
   - `buildWorkshopProfilePrompt()` 仍称外部包只在 worker_threads 中运行，和 os-sandbox 默认自相矛盾 → 改为复用 `formatRuntimeBoundarySummary()`（os-sandbox 写/删+Job、读/网络未隔离、helper 缺失/off 回退 worker_threads、内置 12 worker 等）；
   - `WORKSHOP_PACKAGE_CONTRACT` 与知识片段中的非法 JS “`export const contributes.slots = [...]`” 改为正确对象字面量 `export const contributes = { slots: [...] }`（保留 `contributes.slots` 名称说明）；补齐 `overview.system`/`info` 的显式 resolve、旧 overviewCards 按 id 回退的区别；
   - 给 `PLUGIN_SYSTEM_PROMPT`、`buildWorkshopProfilePrompt()`、`WORKSHOP_PACKAGE_CONTRACT` 8.7、`WORKSHOP_KNOWLEDGE.settings-system-services` 与 `buildPluginProjectBrief()` 补上 **ctx.system 真实数据形状**：`info()`/`live()` 的 `memoryTotal`、`memoryFree`、`disks:[{mount,total,free,used}]`、`uptimeSeconds` 等为**扁平字段**；明确不提供 `cpuUsagePercent` / `live.memory` / `live.mem`。实机曾因此生成读取 `live.memory.total` 的 active 插件，所有内存采样报“数据不完整”；补充知识后重新生成，真实定时提醒、check-now 与横幅均通过。
4. **宿主 AI 包校验**：`validateAiPluginPackage()` 此前 `delete repaired.contributes`，导致草稿审阅保留的 slots/commands 预览在安装清单中无提示丢失；且浅拷贝后直接改写 `draft.manifest.permissions`，违反不修改传入草稿的约定。现改为深拷贝清单并保留经 `validatePluginManifest` 校验的 contributes 预览；回归新增 1 例（保持原草稿不变、保留预览、过滤非法权限）。
5. **实机脚本维护**：`scripts/ai-deep-test.ts` 重写为当前 v0.34 架构版本（真实模型 + 真实生产校验/RPC 安装/运行时测试器/os-sandbox + slots/info/展示元数据/主动服务/规则演练/脱敏）；`scripts/ai-live-verify.ts` 修复缺少 `.run` 目录导致的尾部 ENOENT，以及“扫描结果无条件 record true”的假通过。

## 三、验证结果

- **专项**：`tests/workshop-runtime-test.test.ts` **10/10**；`tests/ai-workshop-profile.test.ts` **6/6**；`tests/ai-workshop-contract.test.ts` **27/27**；`tests/ai-hardening.test.ts` **33/33**；`tests/ai-plugin-package.test.ts` **13/13**；`tests/ai-live-test.ts` 五种形态/等级 + 模型列表 + 错误路径通过；`scripts/ai-deep-test.ts` **57/57**；`scripts/ai-live-verify.ts` **16/16**（最终重跑结果见验证记录）。
- **全量 Vitest**：**155 个测试文件通过；1270 passed / 5 skipped（1275 executed）**；facts 另含 SDK 1 文件 4 用例 → **156 文件 / 1279 用例**；插件 13、默认启用 9、任务 38、RPC 84、规则 395。
- **静态与构建**：`pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`、`pnpm build` 结果见验证记录；`e2e-ui` / 布局审计回归保留既有通过口径（本轮未改 UI/清理/沙箱实现）。
- 说明：全量测试曾与真实模型脚本并行跑，`smart-partial-clean` 1 例短暂出现删除字节为 0；单独重跑与隔离环境全量重跑均通过（见验证记录 §5），建议发布回归不要与实时模型任务并行。

## 四、边界与兼容性

- 不新增 RPC（仍 84）、不新增权限、不改变 v2 插件 API、不改变清理/沙箱执行；`validateAiPluginPackage()` 保留 contributes 预览属于元数据保真，安装后运行时 UI 仍从模块 `export const contributes` 读取（与既有行为一致）。
- 新插件静态检查只会拒绝“存在带 resolve 的声明却完全没有 `ctx.ui.resolve` 调用 / 声明 commands 却完全没有 `ctx.ui.command` 调用”的明显错误；不替代逐文件语义审阅，也不限制合法动态循环注册（动态调用仍包含 `ctx.ui.resolve(`/`ctx.ui.command(` 文本即可通过）。
- 真实模型生成存在随机性；上述一次/多轮实机通过不代表任意模型/每次输出稳定。`deepseek-flash` 可通过模型配置切换，但元数据/形状知识以当前宿主契约为准。
- 运行时测试器、静态契约、testkit 仍不是安全认证或完整 OS 沙箱；os-sandbox 只强制写/删 + Job 回收，读/网络/Node 子进程未隔离；本轮真实模型生成物的运行时验证是 **Node/tsx 内核 + 真实 worker/os-sandbox 子进程** 级别，不包含在 Electron 界面内逐项点击真实模型结果的浏览器级截图验收；页面 bridge、展示元数据由脚本静态/核心 API 断言，`e2e-ui` 为既有合成插件回归。
- 生成模型本次未主动填写可选的 `manifest.contributes` 预览 id（运行时不依赖它，实际 UI 以模块 export 为准）；验证脚本已按“可选，如填写需一致”判定。
