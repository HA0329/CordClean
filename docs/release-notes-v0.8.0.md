# CordClean v0.8.0 发布说明

> 发布日期：2026-12-14  
> 主题：**可信清理深化——分析范围与清理辖区分权、删除授权持久化账本、交互回归修复**

v0.8.0 是在 v0.7.1 工程加固基础上的功能深化版本。它没有继续增加清理规则数量，而是收紧“谁能读、谁能删、删了怎么证明”的边界，并把上一轮用户实机反馈的界面问题一起纳入发布。

## 一、可信清理深化

### 1. 分析范围与清理辖区分权（D2）

**问题背景**：此前 AI 建议的扫描根直接写入 `analysis.roots`，而 `analysis.roots` 同样被内置大文件/重复文件/空目录插件登记为可清理辖区；模型推荐的目录可能因此获得删除授权。

**v0.8.0 变更**：

- 设置结构新增 `analysis.readOnlyRoots`，与手动扫描根 `analysis.roots` 分开：
  - `roots`：用户手动添加，沿用既有行为，内置分析插件可为这些根声明清理辖区；
  - `readOnlyRoots`：只读分析范围，AI 建议只写入这里，**不授予清理权限**。
- `large-files`、`duplicates`、`empty-dirs`：
  - 扫描范围 = `roots + readOnlyRoots`（都为空时仍回退用户主目录）；
  - 清理辖区只来自 `roots`；仅有 `readOnlyRoots` 时不声明清理根，扫出的项目在补偿链阶段被路径策略以 `outside` 拒绝。
- AI 顾问页：
  - 根建议只写 `readOnlyRoots`；
  - 盘符根不可选；
  - AppData、Desktop、Documents、Downloads、Windows、Program Files、ProgramData 等宽目录禁止由 AI 建议加入（`disabled` + 提交过滤）；
  - 提示明确“只授权分析读取，不授予清理权限”。
- 设置页「扫描范围」拆成两组显示：手动扫描根（允许内置分析插件声明清理辖区）与只读分析根（AI 建议新增，仅分析），只读根可即时移除。
- 新增回归测试：`tests/analysis-root-separation.test.ts`（只读根不进入 `pathPolicy.roots()`/`rootOf()`，旧配置缺失字段归一为空数组）。

> 说明：本轮是“AI 建议根只读化 + 手动根沿用既有授权”的兼容式分权，没有把全部 `analysis.roots` 一刀切改为只读，避免破坏现有用户的大文件/重复文件清理；手动根的清理授权仍由用户在设置页显式添加。

### 2. 删除授权持久化账本（D1 跨重启防重放）

**问题背景**：`CleanTicket` 已有一次性 nonce、5 分钟 TTL、执行前复核，但已消费记录只在进程内存中。进程退出重启后，同一张未过期票据的内存防重放记录丢失。

**v0.8.0 变更**：

- 新增 `packages/core/src/domains/safety/ticket-ledger.ts`：
  - 消费记录追加写入 `dataDir/audit/ticket-consumed.jsonl`；
  - 每条记录写入后执行 `fsync`，再向执行器报告消费成功；
  - 记录字段：`nonce`、`ticketId`、`expiresAt`、`consumedAt`（不落盘待删除文件路径）；
  - 启动时加载历史记录，已消费 nonce 在进程重启后仍被拒绝；
  - 账本读取失败/行损坏/不可写时 fail-closed，返回 `ledger-unavailable`，执行器拒绝执行，原文件保留；
  - 过期 nonce 不再参与拒绝（过期本身由票据 TTL 拒绝），控制内存占用。
- `CompensateService.consume()` 接入账本；`CompensateLike.consume()` 返回原因新增 `ledger-unavailable` 并同步 SDK 生成物。
- 新增回归测试：`tests/ticket-ledger.test.ts`：
  - 进程重启后重放同一票据被拒绝且文件不被删除；
  - 账本损坏时 fail-closed，新票据也不能执行。
- 现有票据重放/过期/签发后替换/预览不烧票/权限异常故障注入测试继续作为安全回归。

**边界**：桌面端按单实例运行；本账本防重启后的重放，不声称提供多进程并发事务锁；账本是本机审计记录，不防同一用户拥有数据目录写权限后的恶意篡改（威胁模型仍以“用户本人正常使用/意外恢复”为主）。

## 二、界面与交互

### 1. 修复实机反馈的三个 UI 缺陷

- **任务卡片文字重叠**：`CleanTaskPicker.vue` 恢复拆分前的完整卡片样式（纵向布局、标题省略、描述两行截断、底部对齐），删除 `CleanView.vue` 的重复死样式。
- **退出确认**：
  - 空闲：“要退出 CordClean 吗？”/停止本地后台服务，按钮“退出 / 继续使用”；
  - 扫描中：“扫描尚未完成”/只中断本次扫描，按钮“中断并退出 / 继续扫描”；
  - 清理中：“清理尚未完成”/已完成项保留、未完成项不继续，按钮“仍然退出 / 继续清理”；
  - 修复全局 `.el-message-box` max-width 覆盖导致确认框被撑满窗口的问题：实测宽度 420px（≤460px 回归断言）。
- **系统体检与维护卡片**：修复内置任务 `pluginId='builtin'` 被 `plugin.id === task.pluginId` 误过滤导致全部 0 可用的缺陷；抽成 `health-workflow.ts` 纯函数模型并用真实任务计数覆盖。E2E 实机可见四个工作流均有可用任务与可点击按钮。

### 2. 设置 / AI 顾问中的分权可视化

- 设置页扫描范围卡片区分“手动扫描根”与“只读分析根”，避免用户误以为 AI 添加的目录已经获得删除授权。
- AI 建议根列表对宽目录禁用并解释原因；确认弹窗明确“只读分析，不授予清理权限”。
- `ui-template-integrity` 增加消息框紧凑宽度与“AI 界面不展示模型来源/内置目录/内置兜底/内置候选”断言；Electron E2E 增加退出确认框标题/按钮/宽度/取消关闭断言。
- 发布前清理本地旧凭据：`%LOCALAPPDATA%/CordClean/config.json.bak-before-clear-editor` 的旧 API Key 字段已清空；仓库、生成物与 Git 历史中仅存在测试/文档占位串（如 `sk-test-*`、`sk-clean-guide`），不含真实密钥。

## 三、版本与兼容

- 版本：`0.8.0`（root、`apps/desktop`、`apps/web`、`packages/{shared,core,host,ui,utils}` 与 `APP_VERSION` 同步）。
- SDK 生成基线：随项目版本与类型变更重新生成（45 个公开类型 / 45 个知识分块 / 82 个 RPC；`sdk:check` 通过）。
- **设置兼容**：旧配置没有 `analysis.readOnlyRoots` 时启动归一为 `[]`；既有 `analysis.roots` 行为保持不变。
- **审计文件**：首次执行清理后会在数据目录生成 `audit/ticket-consumed.jsonl`；删除该文件会失去跨重启重放保护，属于不支持的手工操作。
- 未推送远端；tag 与源码包仅本地生成。

## 四、验证结果

| 项目 | 结果 |
| --- | --- |
| 定向安全/插件/视图模型测试 | 新回归 `ticket-ledger` 2、`analysis-root-separation` 2；定向批量 8 文件 / 70 用例通过；7 文件批量 66 用例通过（1 例安全测试受并行临时环境抖动，串行全量通过） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过 |
| `pnpm sdk:generate` / `pnpm sdk:check` | 通过（45 类型 / 45 分块 / 82 RPC） |
| `pnpm test:sdk` | 4 文件 / 24 用例通过（含生成器配置的 4 个额外用例） |
| `pnpm build` | 通过（UI + Electron main/preload） |
| Electron E2E | 7 页面、退出确认框 420px、上下文检查项目版本 0.8.0、扫描全链路通过，无 JS 异常 |
| 全量串行测试（2026-12-14，v0.8.0 发布前） | **131 文件：1115 通过 / 5 平台跳过（合计 1120 个执行用例）**；事实表 132 文件 / 1124 用例口径额外包含生成器配置的 4 个用例（`pnpm test:sdk` 通过）。发布前最后一项 UI 文案回归 +1 后，事实表为 132 文件 / 1125 用例；该回归测试单独 11 用例通过 |
| `pnpm docs:check` | 通过（12 插件 / 38 任务 / 82 RPC / 132 文件 / 1125 用例 / 395 规则） |

## 五、已知限制

- 原生 Cordis 插件仍以宿主用户权限运行，Manifest 权限仍是审阅/声明层，不是 OS 级沙箱；本版没有实现运行时权限代理。
- AI 建议根只读化是兼容式分权，手动 `analysis.roots` 仍可让内置分析插件声明清理辖区；如果后续需要更强的“所有分析根默认只读”，需要配套迁移 UI 与用户授权流程。
- 票据账本防跨重启重放，但不是多进程并发事务锁；数据目录同用户可写，无法防止同一用户的恶意本地篡改。
- 仅支持 Windows；安装包签名、插件签名市场、增量扫描/索引与跨平台仍属于后续版本。
- 全量测试的并行执行仍可能受 Windows 文件占用/进程探测影响，验收以串行全量结果为准。

## 六、后续方向（v0.9+）

- 插件运行时能力代理（Worker 优先、fs/network/subprocess 实际拦截）与插件 testkit；
- 本地签名包/发布者信任、升级权限 diff；
- 声明式规则 schema 版本化与迁移、增量扫描索引；
- 安装包与跨版本迁移，形成 v1.0 论文/发布候选。
