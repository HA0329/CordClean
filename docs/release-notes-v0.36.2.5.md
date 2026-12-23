# CordClean v0.36.2.5 发布说明

> 发布日期：2026-12-23 · 主题：**外部评审核实后的数据安全与契约一致性修复**。本版依据两份外部评审的逐条复核结果，集中修复已确认的数据丢失、统计错误、调度授权、跨壳参数校验、断线重放和关键 UI 缺陷。RPC 仍 **84**、内置插件 **13**（默认启用 9）、默认清理任务 **38**、规则 **395**；无新增依赖、无数据库迁移。

## 一、为什么发这个版本

外部评审不是照单全收的依据。本轮先用真实文件系统、真实 NTFS junction 和真实 RPC 校验做了独立复核，确证以下问题后再修复：

- 同名文件并发搬家时两个源文件都被删除，目标只剩一份内容，却报告移动 2 项、释放 8 字节；
- 目标目录经 NTFS junction 指向受保护目录时，仅凭字符串判断放行写入并删除源文件；
- 符号链接创建失败后再遇源文件还原失败，外层 catch 会把唯一的目标副本也删除；
- 自定义 `task.clean`（含清空回收站）返回的真实字节数没有计入 `freedBytes`，报告与历史显示 0；
- 设置页“授权自动清理”把整个表单展开传给严格 schema，正常操作 100% 被拒绝；
- Electron IPC 直接调用 handler、绕过 `validateParams`；空 `itemIds` 会回退到默认勾选并触发非预演清理；
- 断线后未清空 WebSocket 队列，重连会悄悄重放已向用户报失败的写命令。

评审中的模拟数据数字（例如 40 个任务、89 个 checkbox）没有当作当前产品事实；真实内置默认任务仍为 38 个。Linux 下的平台失败也不当作 Windows 产品缺陷。

## 二、修复内容

### 1. 文件搬家（mover）数据安全

- 文件改用 `COPYFILE_EXCL` 原子占位并复制，同名并发冲突会自动得到不同后缀；目录目标使用进程内保留表避免并发同选。不再出现“两源已删、只剩一份内容”。
- 目标目录在 `mkdir` 前按最近已存在祖先解析真实路径，创建后再 `realpath` 并检查 `isProtected`；NTFS junction 指向受保护目录时会在写入前被拒绝。源路径也按解析后的真实路径检查“目标位于源内/同目录”。
- 链接失败后的状态机：只有源文件确实已还原且目标副本清理成功才返回“已还原”；源还原失败时保留目标幸存副本，并在错误中给出具体目标路径；还原成功但目标副本清理失败也会明确报告残留路径。外层 catch 仅在源文件仍在时清理失败目标，删源后不再自动删除目标。
- 目录联接创建失败后若自动 rename 回滚也失败，错误会如实报告“目录仍在目标位置”及路径，不再谎称已还原。
- 目录搬家的 `bytes` 改用 `folderSize` 统计，不再因 Windows 目录 `stat.size` 为 0 而显示 0 B。

### 2. 清理统计

- 自定义 `task.clean` 成功返回的字节计入 `freedBytes`（`quarantined` 项计入 `quarantinedBytes`），报告、perTask、历史与完成通知一致；清空回收站不再显示释放 0 B。
- vanished 项不再重复计入 `failed`、`failures` 与 `perTask.failed`；自定义任务返回“已不存在”时补计 `vanished`。

### 3. 定时任务授权与运行

- 设置页“授权自动清理”先保存当前草稿，再只传 `planId / everyMinutes / taskIds` 三个允许字段，不再发送 `name/enabled/daily/...` 等额外键。
- `scheduler/authorize` 从实际计划里取并返回非空 `authorizedHash`，不再返回顶层空串。
- 调度插件未启用时，`scheduler/run` 明确报错而不是 `{ok:true}`；界面“立即运行”在未启用时禁用。
- 未保存的草稿与已保存计划不再混用：授权前保存整份当前草稿。

### 4. 跨壳契约与传输

- Electron `cordclean:invoke` 改用共享 `validateParams`，并以自有属性方式查 handler；`clean/start` 空 `itemIds` 在桌面端同样被拒绝。
- Electron 文件夹导航只允许应用自己的 `uiEntry`（hash 路由不受影响）；`will-redirect` 补同样的拦截，不再加载任意本地 HTML 携带 preload 桥。
- JSON-RPC `dispatch` 校验请求对象与 `method`、只查 handler 自有属性、把参数校验纳入统一 try/catch；`null`/`constructor` 等畸形请求在 HTTP/WS 都得到标准 JSON-RPC 错误且连接保持可用，不再产生未处理拒绝或永久挂起。
- HTTP 与 WebSocket 共用 **32 MB** 请求上限；`aiPluginFiles` 另加 **16 MB** 文件总体积（UTF-8 字节）校验，避免 schema 接受但传输层 1009 断开。大于 1 MB 的合法 WS 请求不会再被误杀。
- WebSocket 断线/关闭时清空待发队列并拒绝在途 Promise；重连不再重放已报失败的 `clean/start` 等非幂等请求。

### 5. AI 隐私说明与统计

- AI 页隐私说明改为与真实外发字段一致：主目录体积较大文件夹名/大小、默认已安装软件采集器、启用的上下文摘要、主动补充文本/截图及其可能包含的信息均写明；API Key 说明改为“作为鉴权头直发用户配置的模型 API，不经 CordClean 中转”，不再声称“仅本机、不上传外部服务器”。
- `egress.check` 的字节统计改为完整请求体 UTF-8 大小，不再用截断到 2000 字符的脱敏预览代替（大上下文/截图不再被低估）。

### 6. 清理页 UI、无障碍与文档

- 分类汇总 checkbox 移出 `el-checkbox-group`，不再被组模型接管为“有 value 的选项”，全选/取消/半选恢复正常；顺带消除因缺 `value` 产生的 Element Plus 3.0 弃用告警。
- 点击任务卡片空白、标题或分类标题均可切换勾选；任务与分类 checkbox 补 aria-label；表头“全选安全任务/清空”在扫描/清理中禁用。
- 已有扫描结果时自动收起任务选择面板为摘要（显示已选任务数 + “修改任务”按钮），点击“修改任务”可展开并“收起任务列表”；避免任务卡占屏使 KPI/结果沉底和被底部操作栏覆盖。
- 逐项明细表“操作”列改为 `fixed="right"`，1080px 最小窗口无需横向滚到底才能看到行内操作；逐项 checkbox 补 aria-label。
- README 架构图插件数量由 12 改为 13 并补 `system-info`；修复第 478 行两条链接粘连；`docs/known-issues.md` 移除维护者个人机器的 PAT/代理/推送记录，仅保留通用说明。
- `scripts/e2e-full-audit.mjs` 适配扫描后收起的面板（自动点“修改任务”展开）并修正“反选为空后清空按钮正确禁用”的测试步骤。

### 7. 同日补充修复（版本号保持 v0.36.2.5）

- **启动/状态/停止脚本统一进程身份**：新增 `scripts/process-identity.mjs`，`status.mjs`/`launch.mjs`/`stop.mjs` 共用 `PID 存活 + 完整命令行入口路径` 校验，不再把被无关进程复用的陈旧 PID 当成 CordClean，也修复了根目录前缀误匹配（如 `项目-2` 误判为 `项目`）。`/api/ping` 改为同时校验 HTTP 200 和 `{ok:true,name:"CordClean"}`。
- **BAT 退出码**：7 个启动/状态/关闭批处理保留并返回 `node` 的真实退出码；控制台模式在非零时暂停，不再无条件 `exit /b 0` 吞掉失败。
- **legacy 外部插件 idle 重启用**：旧式单文件 `.mjs` 插件停用超过 5 分钟释放代理后，重新启用会从 `externalPath` 重建 `ExternalPluginProxy`、恢复已保存配置，synthetic 任务改为动态读取当前代理；修复此前“重新启用仍报插件已卸载”。测试可用 `CORDCLEAN_LEGACY_PROXY_IDLE_MS` 覆盖默认 5 分钟以加速验证。
- **窄屏侧栏响应式闭环**：`SidebarNav` 增加 `matchMedia('(max-width: 900px)')` 感知；窄屏默认 68px 图标栏，点击切换或 `Ctrl+K` 时以 232px 浮层展开并聚焦搜索框，`Esc` 或导航后收起，不再篡改宽屏的持久化折叠偏好；图标按钮使用短 `aria-label`，不再回退为长描述。
- **对比度**：主蓝 `--cc-static-deepseek-500` 从 `rgb(65,118,230)` 调为 `rgb(54,102,212)`，白字对比度 4.23→5.24:1（主色文字在浅蓝底上 4.70:1）；`--cc-warning` 从 `rgb(180,105,14)` 调为 `rgb(164,94,11)`，警告纯文本按钮在警告浅底上 3.91→4.64:1。
- **历史页回收站标题**：改为“上次撤销涉及的回收站项”，并注明不是系统回收站总量，消除“Windows 回收站 0 项”的误读。
- **插件卡**：未启用插件的尾注由“支持配置/无配置项”改为“启用后可查看配置”；“热重载”在插件未启用或批量操作中禁用。
- **新增回归**：`tests/status-safety.test.ts`（陈旧 PID 不报运行中、真实启动器才报运行中）、`tests/ui-theme.test.ts`（AA 对比度计算）、`tests/external-install.test.ts`（idle 释放后重启用扫描）。

## 三、未纳入本补丁的已知边界

- 评审中其余 UI/工程项（AI 工坊主标题层级/重复提示/示例卡折行、插件动作按钮折行、Element Plus 全量迁移、CI Release 等待、Linux 跨平台测试解耦、`app/quit` 退出通道统一等）未在本版全部处理；它们不是本次阻塞数据的修复范围。
- 保留既有边界：os-sandbox 仍只隔离写/删与 Job，不隔离读/网络/Node 子进程；API Key 仍保存在本机配置（非 DPAPI 加密）；四段版本号不是 SemVer 2.0.0；发布物仍为源码 zip，未签名、未推送远端。

## 四、验证结果

| 检查 | 结果 |
| --- | --- |
| 版本号 | 保持 **v0.36.2.5**（不升版本）；同日补充修复后重新执行 `pnpm facts && pnpm docs:sync`：**167 文件 / 1331 用例**、115 处文档标记 / 16 个当前口径文档更新 |
| `pnpm typecheck` / `pnpm typecheck:ui` | 均 exit 0 |
| `pnpm test`（v0.36.2.5，完整单次） | **166/166 文件通过；1322 passed / 5 skipped（1327 executed）**；管理员恢复工作区 Medium 后，`os-isolation-runtime` 7/7 也通过 |
| 补充定向回归（status-safety / stop-safety / launch-script / external-install / external-proxy / ui-theme 等） | 9 文件 64 用例通过；覆盖陈旧 PID、真实启动器识别、legacy idle 重启用、AA 对比度、launch 失败日志等 |
| `pnpm verify:checks` | 通过：facts / docs / docs 标记 / SDK / plugins / product baseline / UI layout |
| `pnpm build`（v0.36.2.5） | 通过：UI 1780 模块，桌面主进程、preload、运行时子进程、12 worker、OS 沙箱 helper 重建成功 |
| `e2e-ui.mjs`（真实 Electron） | 通过：7 页、真实扫描全链路、键盘快捷键、插件安装/禁用、工程上下文 `0.36.2.5`；无 JS 异常 |
| `e2e-full-audit.mjs`（真实 Electron，v0.36.2.5） | **46/46 通过** |
| `e2e-layout-audit.mjs` | 35 个页面状态 + 亮/暗弹窗通过：无横向溢出、R20/R28 |
| `verify-clean-ui.mjs --items=3000` | **25/25 通过**；分组勾选等断言通过，0 页面错误 |
| 窄屏侧栏探针（900px） | 通过：默认 68px 图标栏、短 aria-label；`Ctrl+K` 展开 232px 并聚焦搜索、`Esc` 收起；切换按钮展开/收起均生效 |

> 环境说明：管理员已把工作区完整性恢复为 Medium（`icacls` 成功；Electron `v38.8.6` 可正常启动），本次全量测试、构建和 Electron E2E 直接在真实工作区完成；此前报告中的 6 项 ACL 用例失败确认为受限 DSH 会话的 Low 标签所致，本环境已无此问题。

## 五、升级与兼容性

- 从 v0.36.2.4 升级：直接使用 v0.36.2.5 源码，无需改配置；`clean/start` 在 Electron 下也必须提供非空 `itemIds`（与 Web 一致）；批量搬家同名冲突会得到 `name (1).ext` 而不是覆盖；目标目录的 junction 真实路径受保护时会被拒绝。
- **不升版本号**：补充修复继续使用 v0.36.2.5；`docs/release-notes-v0.36.2.5.md`、CHANGELOG、源码 zip 与本地 tag 均更新到同一提交，后续以新的 zip 哈希为准。
- 发布物仍为**源码压缩包**，不是签名安装程序，未推送 GitHub、未创建 GitHub Release。
- 日志位于 `.run/v03625-*.log` 与 `.run/fix-*.log`（仅本地，不进入源码包）；截图已由 v0.36.2.5 E2E 重新生成。
