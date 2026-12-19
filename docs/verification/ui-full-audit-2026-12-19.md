# 全量 UI 交互审计验证记录（2026-12-19 / v0.26.2）

> 环境：Windows 11 · Electron 38 · 真实桌面渲染进程（CDP 驱动）· 临时 dataDir + 临时夹具（3 个 >1MB 文件 + 小文件/空目录/子目录）· `clean.mode=quarantine`<br>
> 脚本：`scripts/e2e-full-audit.mjs`；结果：`.run/e2e-full-audit-result.json`（gitignore）。真实系统只读；清理只作用于临时夹具。

## 1. 执行结果

| 项目 | 结果 |
| --- | --- |
| `node scripts/e2e-full-audit.mjs` | **46/46 通过**，0 未处理 JS 异常/console.error |
| `node scripts/e2e-ui.mjs` | 通过（7 页面渲染、退出确认、侧边栏插件、扫描全链路、主题/折叠/搜索/快捷键） |
| `node scripts/verify-clean-ui.mjs`（mock 3000 项） | **25/25 通过**，0 console.error |
| 全量 vitest | **146 文件全部通过；1201 passed / 5 skipped（1206 执行）** |
| `pnpm verify:checks` / docs:check / typecheck / typecheck:ui | 通过 |
| `pnpm build` / Electron E2E | 通过；12 个 builtin-workers 复制；7 页面/扫描全链路/0 JS 异常 |
| facts | 147 文件 / 1210 用例 / 83 RPC / 395 规则（校验通过） |
| 版本/标签/源码包 | **0.26.2**；标签/源码包见最终交付（未推送远端） |

## 2. 本次发现的真实缺陷与修复

### 2.1 AI 顾问页在插件页启用 AI 后仍显示「AI 插件未启用」

- 复现（修复前）：先访问 AI 页（KeepAlive 缓存）→ 插件页点击启用 AI 清理顾问 → `plugins/list` 为 active、`ai/status` 返回 `available=true`，返回 AI 页仍显示引导态「AI 插件未启用」，顶部按钮保持禁用/不可用。
- 根因：`setPluginEnabled()` 启用后只刷新 plugins/tasks，没有等 worker 服务代理就绪后主动刷新 `aiStatus`；被缓存的 `AiView` 不会重跑 `onMounted`，watcher 受时序影响。
- 修复：`packages/ui/src/api/store.ts` 的 `setPluginEnabled` 在 ai 启用/禁用后主动 `refreshAiStatus()`（最多 3 次、间隔 120ms，直到 `available === enabled`）。
- 回归：`e2e-full-audit` 的 `ai-pages-enable`、`ai-egress-dialog` 在修复后通过（启用后 AI 页按钮可用、外发记录对话框可打开）。

### 2.2 设置页「恢复默认」始终提示“当前设置已经是默认值”

- 复现（修复前）：设置页把「失败重试次数」+1（dirty=true）→ 点击「恢复默认」→ 提示“当前设置已经是默认值（23 项），无需重置”，不出现确认框。
- 根因：`resetDefaults()` 把 `buildPatch()`（嵌套内核设置形状）传给 `previewResetDefaults()`；后者按扁平表单快照解析，全部字段回退默认 → changes 恒为 0。
- 修复：`packages/ui/src/views/SettingsView.vue` 改为 `previewResetDefaults(form)`。
- 回归：`e2e-full-audit` 的 `settings-defaults-cancel` 在修复后通过：数字项 +1 → dirty=true → 恢复默认出现确认框 → 取消 → 放弃修改出现确认框并关闭；0 错误。

## 3. 46 项审计覆盖（真实 Electron）

- **壳层**：7 页面逐一点击渲染；主题亮→暗→亮；侧边栏折叠/展开；搜索过滤/清空；退出确认（继续使用）。
- **概览**：刷新；复制摘要；恢复与历史/去清理页/去清理导航；一键扫描 → 进入扫描进度 → 取消扫描确认 → 结果页 → 去选择可清理项。
- **清理**：任务选择清空/全选安全/全选任务/反选；仅勾选大文件 → 扫描选中任务 → 结果页 → 清理页；统计/分组/维护计划预览；分组/明细/受保护三视图；4 个风险筛选；搜索 big-a 过滤并清空；分组说明展开/收起、明细钻取、返回分组；详情抽屉打开/关闭；选中筛选结果/反选/清空选择；移动到…输入框取消；确认清理对话框取消；确认清理 → 进度 → 隔离区出现（夹具 3 项）。
- **历史/隔离区**：刷新、tabs 切换、搜索过滤/重置；隔离区恢复选中 → 恢复；清空历史确认取消；清空隔离区确认取消。
- **插件**：搜索/重置筛选；规则命中对话框；配置对话框取消；大文件热重载（worker active）；源码对话框；添加插件取消；安装插件包取消；失效快捷方式启用（active/worker）→ 停用（stopped）。
- **设置**：搜索/清空；数字项 dirty → 恢复默认确认取消 → 放弃修改确认；导出/导入按钮可用性；新建定时任务 prompt 取消；按间隔/每天固定时间切换；最近日志打开/关闭；应用日志设置；复制环境信息。
- **AI/工坊**：插件页点击启用 AI / AI 插件工坊；AI 页可用状态与按钮；外发记录对话框；工坊检查工程上下文；打开接口设置抽屉并关闭。
- **全程**：无未处理异常/console.error；按钮盘点（各页可见按钮）随结果保存。

## 4. 其它回归（既有脚本）

- `verify-clean-ui.mjs`：25/25 通过（mock 3000 项、分组/明细/风险筛选/确认摘要/取消/亮暗主题）；clean 页大数据量路径不被本轮改动影响。
- `e2e-ui.mjs`：7 页面 + 侧边栏插件（真实 worker 外部 widget）+ 工坊上下文 + 真实扫描/错误/维护计划/明细/抽屉 + 主题/折叠/搜索/快捷键通过。
- `ai-deep-test.ts` / `ai-live-verify.ts`：v0.26.1 已真实验证 28/28 + 16/16；本轮未改 AI worker 服务逻辑，仅改 UI store 状态刷新。
- 全量 vitest：146 文件全部通过（1201 passed / 5 skipped；1206 执行）。

## 5. 未由本轮 UI 脚本实际点击的按钮（边界）

- **OS 原生副作用**：导入设置的系统文件选择器、打开数据目录/编辑器/日志目录、导出设置/诊断 JSON、用系统程序打开源码。未实际触发外部窗口或写用户目录；仅验证按钮存在/可用或跳过。
- **真实模型调用**：AI 页获取模型/测试连接/开始分析；工坊生成/继续修改/修复/运行时测试。UI 脚本不消费 API Key；其服务级真实模型链路由 v0.26.1 的 deep-test/live-verify 验证，本轮修复后 UI 可用性由启用/对话框检查验证，未在 UI 上重复模型生成。
- **破坏性确认动作**：清空历史/清空隔离区只验证到确认框（取消），未执行清空；外部包实际安装/卸载、定时任务保存/立即运行/授权/清除授权、添加扫描根/排除项、删除任务确认等未逐一走完；对应后端逻辑由单元/集成测试覆盖。
- **说明**：`scripts/e2e-full-audit.mjs` 的 `messageBox` 关闭辅助函数使用可见性过滤（Element Plus 会在 DOM 保留隐藏的旧 MessageBox/ Dialog），并对动画稳定等待后使用真实 CDP 鼠标事件；早前的失败均为测试脚本在对隐藏 MessageBox 取 querySelector、同步 InputNumber 事件/滚动点击、自动化进程残留等测试侧问题，不是产品缺陷。

## 6. 关联

[release-notes-v0.26.2.md](../release-notes-v0.26.2.md) · [current-baseline.md](../current-baseline.md) §20 · [e2e-full-audit.mjs](../../scripts/e2e-full-audit.mjs) · [e2e-ui.mjs](../../scripts/e2e-ui.mjs) · [verify-clean-ui.mjs](../../scripts/verify-clean-ui.mjs) · [settings-view-model.ts](../../packages/ui/src/views/settings-view-model.ts)

> 说明：本记录中的“46/46”为新增全量按键/交互审计脚本的检查数；不含 `e2e-ui`、`verify-clean-ui`（25 项）、全量 vitest 与真实模型测试的检查数。外部 OS 按钮与真实模型 UI 生成调用仍属未实际点击的边界。
