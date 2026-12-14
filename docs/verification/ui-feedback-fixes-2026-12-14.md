# 界面反馈修复记录（2026-12-14）

用户实机截图反馈的三个问题及同类修复：

## 1. 扫描与清理页任务卡片文字重叠

**原因**：49.4 将任务列表拆到 `CleanTaskPicker.vue` 后，子组件只复用了简化样式，缺少原卡片的
`display:flex; flex-direction:column; gap`、标题 `flex:1`/单行省略和描述两行截断；父页面仍保留
一份 scoped 旧样式，造成维护上的重复与视觉回归。

**修复**：

- `CleanTaskPicker.vue` 恢复原任务卡片完整布局样式（卡片间距、标题/描述省略、底部风险与单独扫描按钮、`margin-top:auto` 对齐）；
- 删除 `CleanView.vue` 中已失效的重复任务卡片 CSS；
- Electron E2E 重新截图核验：卡片标题、风险标签、单独扫描按钮不再重叠。

## 2. 退出提示文案不贴合场景

**原因**：空闲时也固定提示“正在进行的扫描或清理会被中断”，语气生硬且与实际状态不符。

**修复**：

- 新增纯函数 `packages/ui/src/quit-confirmation.ts`；
- 空闲：标题“要退出 CordClean 吗？”，说明会停止本地后台服务，按钮“退出 / 继续使用”；
- 扫描中：标题“扫描尚未完成”，说明只中断本次扫描、下次可重新扫描，按钮“中断并退出 / 继续扫描”；
- 清理中：标题“清理尚未完成”，明确已完成项保留记录、未完成项不会继续执行，按钮“仍然退出 / 继续清理”；
- 回归测试：`tests/quit-confirmation.test.ts` 3 例。

## 3. 系统体检与维护卡片全部为 0、按钮不可用

**原因**：内核注册内置任务时 `TaskDescriptor.pluginId` 统一为 `builtin`，而
`HealthWorkflowCenter.vue` 用 `state.plugins.some(plugin => plugin.id === task.pluginId && plugin.enabled)`
过滤，永远匹配不到，导致 38/39 个任务都显示“相关插件未启用或未注册任务”。

**修复**：

- 新增 `packages/ui/src/components/health-workflow.ts`：
  - `pluginId === 'builtin'` 或未匹配到具体插件 id 的任务按 `tasks/list` 已注册状态视为可用；
  - 已知插件 id 仍尊重 `plugin.enabled`，禁用插件任务不会进入体检卡片；
- `HealthWorkflowCenter.vue` 使用纯函数模型，四个工作流恢复真实可用任务数与启用按钮；
- 回归测试：`tests/health-workflow.test.ts` 3 例；
- Electron E2E 实机截图：系统维护 29、磁盘空间 3、隐私整理 5、启动与应用 1 个可用任务，完整系统扫描 38 个任务。

## 4. 退出确认框被全局样式撑满窗口（追加修复）

**原因**：`styles.css` 的全局 `.el-message-box { max-width: calc(100vw - 32px) }` 覆盖了 Element Plus
默认的 `--el-messagebox-width: 420px`；消息框本身 `width: 100%`，于是空闲退出确认框被拉成近乎整屏宽，
显得笨重。

**修复**：

- 改为 `max-width: min(var(--el-messagebox-width, 420px), calc(100vw - 32px))`，保留窄屏适配，同时恢复桌面端 420px 紧凑宽度；
- E2E 增加退出确认回归：弹出标题/按钮检查、宽度必须 ≤460px、截图、取消关闭后继续后续用例；
- 实测确认框宽 **420px**，标题“要退出 CordClean 吗？”，按钮“继续使用 / 退出”。

## 验证

- 定向测试：`health-workflow` 3、`quit-confirmation` 3、`ui-template-integrity` 10 全部通过；
- `pnpm typecheck` / `pnpm typecheck:ui`：通过；
- `pnpm build`：通过；
- Electron E2E：7 页面正常，系统体检卡片与任务卡片截图核验通过；
- `pnpm docs:check`：通过（130 测试文件 / 1119 用例）。
