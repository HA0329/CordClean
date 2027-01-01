# CordClean v0.36.2.6 发布说明

> 发布日期：2027-01-01 · 主题：**清理安全策略收敛 + 热门应用规则库扩充**。本版按「系统清理与优化助手」安全原则完成 P0–P2 修正，并把规则库从 37 类 / 395 条扩充到 **40 类 / 448 条**（默认装载 38 类 / 397 条）：新增 NVIDIA/AMD 显卡驱动安装缓存、WorkBuddy / CodeBuddy / 豆包桌面端 / Trae / Claude Desktop / Cursor / Windsurf 缓存与日志规则。RPC 仍 **84**，内置插件 **13**（默认启用 9），默认清理任务 **41**。

## 一、清理安全策略

- **回收站**改为 `risky`、默认不选，草稿带 `irreversible: true`，不进入推荐与“全选”；确认弹窗增加“不可恢复”勾选确认。
- **下载目录**（`downloads-1/2/3`）与 **`Windows.old`**（`windows_old-1`）改为 `readonly: true` 只读报告，只展示路径/大小，不进入清理候选；新增 `CleanItem.irreversible` / `CleanItem.readonly`、`RuleTarget.readonly` 标记与 UI 标签。
- **启动项**：HKCU Run 与用户启动文件夹优先用 `StartupApproved` 禁用（可恢复）；计划任务用 `/DISABLE`；HKLM / 公共启动文件夹仍删除但保留 `.reg` 备份；安全软件/OEM/输入法/云同步给出“建议保留”提示。
- **更新缓存**：`system_admin-1` 保持 `clear_dir + skipIfInUse + requiresAdmin`，不自动停止或修改 `wuauserv` 服务状态；Prefetch、`Windows\Temp`、`SystemTemp` 补 `skipIfInUse` 与 `requiresAdmin`。
- **系统工具只读引导**：清理页新增 `cleanmgr`、存储感知、DISM（不带 `/ResetBase`）、任务管理器启动项、Windows.old、还原点/卷影副本只读查看入口。
- **只读诊断与对比**：概览页新增内存占用 ≥85% 提示；清理结果页展示清理前后系统盘可用空间对比。

## 二、规则库扩充（395 → 448 条）

- **NVIDIA 驱动更新缓存（6 条）**：NVIDIA App 的 `UpdateFramework/ota-artifacts/{grd,crd,nvapp}`、旧版 GeForce Experience `Downloader`、NVIDIA App 日志、`C:\NVIDIA` 旧版独立安装包解压残留。
- **AMD 驱动安装残留（1 条）**：`C:\AMD` 驱动/芯片组安装包解压残留。
- **AI 工具缓存（46 条）**：
  - WorkBuddy、CodeBuddy IDE / CLI 的日志、缓存、traces、诊断与扩展安装包缓存；
  - 豆包桌面端 14 条：HTTP 缓存、Code Cache、GPUCache、Dawn / ShaderCache、Crashpad、Local Traces、CRX 缓存、`gecko_cache`、`update_data`；
  - Trae / Trae CN 日志；
  - Claude Desktop 传统安装与 MSIX 安装的 Cache / Code Cache / GPUCache / logs；
  - Cursor、Windsurf 的 Cache / Code Cache / CachedData / logs。
- 所有新增分类均为 `caution`、默认不勾选；缓存/日志规则均 `skipIfInUse`，显卡驱动安装残留规则需管理员；明确不触碰已安装驱动、DriverStore，以及 WorkBuddy / CodeBuddy / 豆包 / Claude / Cursor / Windsurf 的会话、工作空间、登录态、技能、记忆、配置与数据库。

## 三、文档与工程

- 更新审查报告、README、缺陷记录与当前口径；规则审计 40 类 / 448 条 / 469 个候选根目录，结构校验 0 错误，新增规则无路径策略拦截。
- 同步 facts / docs 标记 / SDK / 内置 worker / 桌面端产物；`typecheck`、`typecheck:ui`、`facts:check`、`docs:check`、`docs:sync:check`、`plugins:check`、`product:baseline:check`、`ui:layout:check`、`build:desktop` 通过；规则相关 22 个用例通过。
- 当前事实口径：13 插件 / 41 任务 / 84 RPC / 168 测试文件 / 1339 用例 / 448 规则。

## 四、已知边界

- `MEMORY.DMP` 位于受保护 `%WINDIR%` 根，规则导入会被安全策略拒绝，因此不强行新增删除规则，改由系统工具卡片引导用磁盘清理处理。
- 本版不新增内存整理、批量禁用服务、电源计划/GameDVR/HAGS、关闭 VBS/Defender 等高风险优化项。
- 本地环境无 `git`，本版以源码 zip 分发，未提交/推送远端。
