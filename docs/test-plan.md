# 测试设计（全量测试分层）

当前测试规模请以 `pnpm facts` 重新生成的 [项目事实表](project-facts.md) 为准；本文不维护独立的测试数量快照。

> 数量口径以 [项目事实表](project-facts.md) 为准；本文件随测试增删同步更新，不要在各处手写用例数。

日志系统：`tests/logging.test.ts`（轮转/保留/脱敏/RPC 降噪/内核日志统一）。

真实模型验收：`docs/verification/ai-workshop-live-test-2026-10-26.md`（非 CI，手工执行；覆盖 cleaner/widget/active/多文件 client 页面 + desktop 草稿）；总耗时约 50 s（`pool: 'forks'`）。

## 分层

| 层 | 目录/文件 | 关注点 |
|---|---|---|
| 安全/路径 | path-policy / path-attack / paths-normalize / fs-safety / compensate / capabilities | 路径逃逸、保护目录、长路径/UNC/设备路径 fail-closed、票据与授权、插件能力边界、清空白名单 |
| 传输/鉴权 | rpc / host-server / validation / api-flow | token、Host（DNS rebinding）、Origin、WS maxPayload、畸形 URL、参数校验、真实 handler 全链路 |
| 安全回归 | batch1-hardening | settings 原型污染/自愈、`addClearRoot` 放大、清理会话收尾、旧扫描覆盖、撤销凭据 |
| 平台/插件 | plugins / plugins-robust / worker-host / external-proxy / external-install / generic-plugin / plugin-window / architecture | 插件生命周期、worker 故障隔离、外部插件信任边界（fsRoots/env/clearRoot）、原生 Cordis 插件、UI 贡献/iframe/窗口托盘、依赖方向 |
| 引擎/规则 | engine / engine-robust / rules / rule-pack-evaluator / plugin-rules / quarantine / sessions / scheduler / undo / in-use / safety-hardening / internal-delete | 扫描清理、规则与 protected 语义、隔离恢复、会话中断、调度授权、目录预检/逐项降级、一次性令牌、内部删除通道 |
| AI | ai / ai-shapes / ai-robust / ai-context / ai-selection / ai-tools / ai-vision / ai-stream-analyze / ai-model-metadata / ai-config-defaults / ai-budget / ai-plugin-workshop / ai-plugin-native-kinds / ai-hardening / ai-workshop-profile | 三种接口形态、推理等级、重试、隐私脱敏、选择项校验、模型元数据、流式分析、原生插件提示词/契约 |
| AI 提示词/知识与上下文（v0.33.0） | `ai-workshop-contract` / `ai-hardening` / `ai-workshop-profile` / `ai-workshop-context-check` / `plugin-manifest` | PLUGIN_SYSTEM_PROMPT/WORKSHOP_PACKAGE_CONTRACT 覆盖 slots（三锚点、order、resolve/fallback、失败边界）与展示元数据（icon/locale/detail/locale 文件/详情上限）；知识检索 slots/display/bundle-patch；上下文 lifecycle/completed/knownLimits 同步；manifest `contributes.slots` 预览、prepare 保留合法展示字段与 slots id；顾问契约 v5 / 工坊上下文常量 6 |
| 设计属性 | e7-unload / e8-dependency | E7：正例 `ctx.effect` 资源卸载归零；反例未登记资源残留对照。E8：provider/consumer 依赖挂起与自动恢复（[E7](experiments/e7-unload-residue.md) / [E8](experiments/e8-dependency-response.md)） |
| 界面区域模型 | `overview-view-model` / `clean-view-model` / `plugins-view-model` / `ai-view-model` / `ai-workshop-view-model` / `history-view-model` / `settings-view-model` | 各功能区三态、空状态分型、筛选/排序/批处理/错误分类/引导态等纯函数单测 |
| 内置插件契约 | `plugin-<id>-contract` ×12 + `audit-plugin.ts` | 每个内置插件独立：默认状态、启用路径、任务注册数量与清单一致、任务元数据合法；真实扫描审计只读 |
| UI 模板完整性 | `ui-template-integrity` | 静态扫描 Vue 模板：无正则/转义片段、h1-h4 无 emoji 图标、原生 button 必须 type、体积统一 formatBytes、AppIcon 引用齐全 |
| 图标系统 | `ui-icons` | 16px 网格、Regular 1px / Medium 1.3px、symbol sprite 双线重、无业务内联 SVG、无旧 AreaIcon/SectionIcon 调用、无散落 emoji、任务 emoji 兼容映射 |
| 视觉基础层 | `ui-theme` | DSH 式静态色板/语义 token、4/8/12/16/20/28 圆角、发丝线 + elevation、superellipse/round 配对、字体与字重 ≤500、无渐变/组件字面量颜色、Element Plus 语义映射 |
| Vue 组件包装器 | `ui-components` | CcButton/CcInput/CcSelect/CcMenu/CcModal/CcTooltip 契约；业务模板无直接 Element 原语；设置卡片 R20、模式弹窗 R28、0.5px 发丝线 |
| Bundle 展示元信息 | `plugin-display` / `plugin-package` / `plugin-package-manager` / `plugin-package-api` | locale 回退链、meta/详情校验、诊断降级、icon/locale/detail 读取、`PluginRuntimeInfo.display`、`plugins/bundle` RPC 与声明式 `bundle.json` 成员校验 |
| 声明式 UI slots | `ui-slots` / `ui-components` | `UI_SLOT_DEFINITIONS`（overview.cards/overview.banners/overview.system/plugins.header）、未知/重复贡献拒绝、旧 overviewCards 兼容、`UiSlotOutlet` 与解析/fallback/生命周期、`info` 键值渲染（≤24 行）；e2e 沙箱插件 `plugins.header` 贡献/禁用移除、概览 `overview.system` 电脑信息 |
| 电脑信息内置插件（v0.35 / 2.0） | `system-info-plugin` / `system-info-telemetry` / `ui-info` / `ui-components` / `ui-slots` / `e2e-ui` | `system-info` 默认启用 in-process widget、通过 `overview.system` 贡献 `type=info` + `rows`/`dashboard`、`refreshMs=1000`；CPU 总体/每核时间差分与趋势上限、硬件 JSON 解析、网络摘要、dashboard 受控解析/边界/回退、uptime 本地走时；resolver 返回实时锚点、3 个指标、磁盘、4 组档案并禁用撤回/重启用恢复；e2e 验证运行时长走时、采样更新、硬件档案、截图 |
| 大文件扫描 2.0 / 概览排版（v0.36） | `large-files-insights` / `builtin-a-workers` / `ui-components` / `e2e-ui` / `e2e-layout-audit` / `ui:layout` | `large-files` 版本 2.0.0、worker 导出 `contributes`（metric + list 两个只读概览摘要）并注册 `ctx.ui.resolve`；扫描后洞察聚合（目录/扩展名/最大文件/年龄/状态）、未扫描占位、禁用撤回/重启用归零；`CORDCLEAN_BUILTIN_WORKER=0` 进程内回退由 PluginManager 统一登记；`defineCleanerPlugin` 转发 `contributes`；`OverviewView` 4 统计卡宽屏一行、无重复磁盘卡，`PluginsView.cardsFor` 统计 `overview.*` slots；e2e 插件卡/布局回归 |
| JSON bundle patch | `bundle-patch` / `builtin-manifest` | 官方 `cordis.patch.json` 成员/默认启用、层叠 disabled/config 整块替换、受信 id/`!!js` 拒绝、用户层 `bundle.patch.json` 运行期覆盖与坏 overlay 不阻塞、生成物漂移 |
| 界面导航 | `ui-navigation` | 区域解析、深链接/瞬态页回落、搜索过滤、快捷键、偏好存储容错、状态徽标 |
| 选择交互 | selection | 推荐/分组/筛选/排序/汇总纯函数与千条级性能 |
| 界面 | `scripts/e2e-ui.mjs`、`scripts/e2e-layout-audit.mjs`、`scripts/verify-clean-ui.mjs` | 7 页面渲染、插件本地化/详情、扫描链路、v2 选择交互；布局审计 7 页 × 5 状态（亮/暗 × 1304/960/600px）+ 弹窗 R28/无溢出；无头 Edge 千条级验收 |
| 审计/基准 | `scripts/audit-plugins.ts`、`scripts/audit-rules.ts`、`bench/scan.bench.ts` | 插件契约审计（只读）、规则库审计、性能基准 |
| 文档口径 | `scripts/check-docs.mjs`（`pnpm docs:check`） | README、architecture、thesis-outline、test-plan、benchmark、mentor-brief、package.json 与 `docs/project-facts.json` 的数量/术语/性能快照一致 |

## 命令

```bash
pnpm test              # 全量（先构建 UI，再 vitest）
pnpm facts             # 重新生成 docs/project-facts.json / .md
pnpm docs:check        # 文档口径检查（CI 也会跑）
pnpm exec vitest run tests/e7-unload.test.ts --reporter=verbose   # E7 卸载残留对照实验（输出 E7_RESULT）
pnpm exec vitest run tests/e8-dependency.test.ts --reporter=verbose # E8 依赖响应实验（输出 E8_RESULT）
pnpm test:security     # 安全/路径层
pnpm test:platform     # 平台/插件边界层
pnpm test:engine       # 清理引擎/规则层
pnpm test:ai           # AI 层
pnpm test:api          # 传输与 API 全链路
pnpm typecheck         # tsc 类型检查（TS 源码；不含 .vue 模板）
pnpm build:desktop && node scripts/e2e-ui.mjs
node scripts/verify-clean-ui.mjs   # 需先 pnpm build:ui
pnpm bench && pnpm exec tsx scripts/audit-plugins.ts
```

## 设计原则

1. **测试真实路径**：API 测试走真实 `startHostServer` + handlers，不 mock 传输；
2. **安全属性优先**：每一条删除相关改动必须配保护目录/路径逃逸用例；涉及传输层的改动必须配 Host/Origin/token 回归；
3. **隐私断言**：AI 请求体不得包含真实路径、文件名、Key；
4. **隔离可验证**：worker 崩溃/超时必须有独立用例；
5. **失败可诊断**：断言失败信息包含路径、方法名或 sessionId；
6. **口径写进 CI**：数量/性能数字只允许从 `docs/project-facts.md` 与 `docs/benchmark.md` 引用；改数字必须同时跑 `pnpm facts` 和 `pnpm docs:check`；
7. **边界写测试**：批次1 起新增的信任边界（`clean/start` 只认 itemIds、settings 段校验、外部插件 fsRoots/clearRoot）必须有对应用例，见 `tests/batch1-hardening.test.ts`、`tests/external-install.test.ts`。

## 已知缺口

- 没有真实文件锁的句柄占用测试（依赖只读文件模拟）；
- `app/open-path` 命令注入修复（D-25）暂无专门单测，目前靠代码审阅 + E2E 覆盖；
- Electron 外壳的 CSP / `sandbox: true` / 导航拦截（批次1）缺少自动化断言，依赖人工/E2E；
- E2E 脚本覆盖主流程；AI 工坊、AI 分析结果渲染、插件状态/事件、插件 iframe 页面、悬浮窗与独立清理进度页本次用临时 CDP 专项验证，尚未固化为独立 `scripts/e2e-*.mjs`；
- E8 曾发现 provider 禁用后 consumer 的 Cordis fiber 进入 PENDING、但插件管理器 status 仍为 active；已修复为从 fiber 状态派生 `suspended`（`tests/e8-dependency.test.ts` 覆盖）；
- UI 无组件级单测（仅 CDP 端到端）；Vue 模板/脚本类型由 `pnpm typecheck:ui`（vue-tsc）覆盖并已接入 CI，但还没有 UI 组件渲染测试；
- 没有性能回归门禁（bench 需手动跑，参考 `docs/benchmark.md`）。
