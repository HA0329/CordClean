# CordClean v0.6.15 实机全流程测试记录（2026-11-30）

> 基线：`main` HEAD `3b71c0c`（版本 0.6.15，规则 395，测试 946）。
> 环境：Windows 11 IoT Enterprise LTSC 24H2（26100）· Ryzen 5 5600 · 15.9 GB · Node 24.22.1 · 管理员运行。
> 隔离：安装目录 `D:\桌面\deepseek-harness\rmtest-2026-11-30`、应用数据目录 `CORDCLEAN_DATA`、
> 测试插件/fixture/隔离区均在 `%TEMP%`/上述测试根的 mkdtemp 目录；未删除真实用户文件、未清理真实系统关键项。
> 原始证据：`.run/rmtest-p2.json`、`rmtest-p3.json`、`rmtest-p4.json`、`rmtest-p6.json`、`rmtest-p7.json`、`rmtest-p8.json`、
> `rmtest-ai-advisor.log`、`rmtest-ai-workshop.log`、`rmtest-upgrade-result.json`、`rmtest-install-*.log`。
> 截图：[P1 安装后界面](evidence/real-machine-2026-11-30/p1-install-fresh.png)。

## 总体结论

**可放心用于个人/受控环境的日常清理（管理员运行、默认不勾选高风险项）；不建议无人值守自动清理。**
主要安全链（隔离/恢复/撤销/路径策略/清理中断/隔离区篡改）在实机与 fixture 攻击场景下均按 fail-closed 工作；
本轮发现 **8 个真实缺陷**（1 个数据丢失高危、2 个中危、5 个低危），已全部修复并补回归测试；仍有限制见 §9。

## 1. P1 安装 / 首次启动

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 全新安装（v0.6.15 包复制到独立目录 + 首次启动） | ✅ | 依赖安装/构建/启动约 50s；`/api/ping` 200；RPC `app/info` = `{version:'0.6.15', dataDir: 隔离目录, shell:'web', elevated:true, bootMs:432}`；真实 `%APPDATA%\CordClean` 未创建 |
| 版本显示 | ✅ | 页面标题 `CordClean · 模块化电脑清理工具`；RPC version=0.6.15；截图见上 |
| 升级路径（覆盖安装包文件，保留原 dataDir） | ✅ | 同 dataDir 重启仍为 0.6.15；`scan.concurrency=3`、`ui.editorCommand=notepad` 保留；`shortcuts` 仍 enabled/active；任务 39（38 + 手动启用 shortcuts 的 1） |
| 卸载（删除安装目录，保留用户数据） | ✅/观察 | 安装目录删除后端口关闭、无残留进程；dataDir 保留（用户数据不随卸载删除）；无系统级写入；首次删除因 pnpm/构建子进程文件锁失败，等待数秒后成功 → **建议用 `7-关闭CordClean.bat` 正常退出**，不要强杀 |
| 管理员权限 | ✅ | `elevated=true`；受保护/系统任务的 requiresAdmin 标记与提示生效（P2 扫描 0 崩溃） |
| 非管理员 | ⚠️ 未验证 | `runas /trustlevel:0x20000` 在本机直接失败（cmd/echo 也失败），不创建标准用户/不改系统账户；本机仅验证管理员路径 |
| 首次启动无配置 | ✅ | 空 dataDir 正常启动；默认设置、12 插件、38 任务；无扫描/历史数据时 UI/扫描正常 |

## 2. P2 扫描正确性

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 38 个默认任务全覆盖 | ✅ 38/38 任务 status=ok | 合并 417 项 / 5,069,449,277 B / 34 错误（30 EPERM + 2 EBUSY + 2 ENOENT）；未取消；耗时 6,638 ms（`rmtest-p2.json` p2.1） |
| 规则库 395 条实际命中 | ✅ | 加载 395/37 类（catalog 265 + extra 130），接受 306，rule tasks 31；**61/306 条规则命中**（14 个 rule 任务、313 规则项；safe 276 / caution 37 / protected 20 / 默认勾选 50）（p2.2） |
| 误报抽样（用户文档/运行时/系统组件） | ✅ 用户文档 0/40 | 325 个命中路径：AppData 307、Windows 10、ProgramData 3、其它 5；40 项抽样中 32 缓存/日志 + 8 人工复核（应用缓存/插件模块/Edge 库），用户文档误报 0；系统组件命中均为 Logs/Cache/LogFiles，无关关键组件 |
| 扫描取消 | ✅ | 启动 250ms 后 abort：cancelled=true、252ms、已产出 30 项；lastScan 为取消报告，随后快扫可替换（p2.3） |
| 并发扫描 | ✅ | 间隔 150ms 两次 scan：前一次 cancelled=true、后一次 ok；lastScan 归属后一次，无旧结果覆盖（p2.4） |
| 超大目录 / 深目录 / 长路径 / Unicode / 只读 / ACL 拒绝 | ✅ | 4500 项 440ms；深 32/64 层（>maxDepth 静默截断不崩）；335 字符长路径 1 项/2ms；Unicode+空格 1 项；只读 1 项；ACL 拒绝 0 项+1 EPERM；System Volume Information 0 项+1 EPERM；均 status=ok（p2.5） |
| 全任务 3 轮稳定性/内存 | ✅ | 7189/5730/5726ms，419 项/轮、~5.07GB/轮、32 错误/轮；heap 34.2/44.1/43.4 MB、RSS 138/160/173 MB，无堆增长迹象（p8.1/p8.2） |
| fixture dryRun 10 轮 | ✅ | 2000 文件、cleaned=2000/failed=0，400–497ms，文件未删，无泄漏（p8.3） |

## 3. P3 清理安全链

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 隔离区→恢复→彻底删除 | ✅ | 1 项隔离 cleaned/quarantined=1 → restore=1（内容一致）→ 再隔离 → purge removed=1、隔离区残留 0 |
| 撤销（undo RPC） | ✅ | available → restored=1 并清凭据；重复 undo 返回零值可读；目标冲突 failed=1 可读、凭据保留，修复后可重试 |
| 受保护路径 / 路径穿越 / 链接 | ✅ | kernel32.dll 等 5 项 protected；伪造 protected:false 直送 clean → cleaned=0/failed=5；symlink/junction 不跟随，外部 sentinel 完好；删除 junction 本身只删链接 |
| 大目录降级 | ✅ | 4000 文件 dryRun 3ms、实清 1178ms、failed=0 |
| 只读文件/目录 | ✅ | 自动去只读后删除（设计行为）；被 cwd 占用目录 failed=1 且 EBUSY 可读，解除后成功 |
| 清理中断 + 重启 | ✅ | 1200 文件中途 abort：cancelled=true/cleaned=18；隔离区清单 18 行可解析、剩余 1182；重启后 running→interrupted、lastScan 清空、未声明辖区扫描 protected；清理状态一致 |

## 4. P4 插件系统

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 12 内置插件逐个 停→启→扫描→reload→停 | ✅ 142/142 | 规则库 31 任务/262 项、startup 92 项、registry/leftovers 均正常；全停后任务/服务/UI 归零，重启 12 stopped 无 error |
| 外部单文件插件安装→运行→卸载 | ✅ 19/19 | 生成文件删除、插件列表回 12、任务回 38；重复安装拒绝；卸载后可重装 |
| v2 包（UI page） | ✅ 33/33 | clientPage + `/plugin-assets` 200 + CSP；路径穿越 404；卸载目录消失、`.trash` 备份保留 |
| 插件异常隔离 | ✅ 19/19 | setup 抛错 status=error 可读不影响其他；scan 抛错仅该任务 error；可停用/重试/卸载 |
| UI 贡献 | ✅ 18/18 | 声明式 cards/pages/statusItems/commands 注册与卸载消失；页面型 clientPage 卸载后不可解析 |
| 重复/升级/重装 | ✅/诊断 | 重复安装拒绝；upgrade 1.0.0→1.1.0 成功、任务 v1→v2、UI 不重复；卸载后重装成功；`.trash` 为设计行为 |
| **失败安装 staging 清理（修复后）** | ✅ 修复 | 失败/重复安装后 `.staging` 为空；重启仍为空；回归测试 `tests/workshop-api.test.ts` |

## 5. P5 AI（真实模型）

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| AI 顾问真实模型矩阵 | ✅ **20/20** | probe、真实分析、图片+文字（vision）、选择清理项、隐私（出站无路径/文件名/Key）、错误 Key/断网/非法模型/超时/限流/截断/取消、并发、重启恢复、首次使用 |
| AI 插件工坊真实模型矩阵 | ✅ **28/28** | 生成→validate→安装→启用→真实扫描→卸载；依赖 is-number、原生插件、UI page、依赖失败回滚、中文/空格/超长需求、取消、并发、超时、重启、重复安装 |
| 临时 Key | ✅ 有效（deepseek-flash/deepseek-v4-pro）；未落盘 | `.run/rmtest-ai-models.json`、`rmtest-ai-advisor.log`、`rmtest-ai-workshop.log` |

## 6. P6 调度与状态

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| scheduler 启动补跑 | ✅ | 过期 lastRuns 3h → 补跑 1 次，事件 `{catchup:true, appRunningOnly:true, nextAt:未来, items:3, bytes:45496, errors:0}`；lastRuns 写回；重启不重复补跑 |
| 重启持久化 | ✅ | settings 5/5 保留、history 1 条保留、插件启停状态保留、tasks=37（停用 recycle 后）；lastScan=null（仅内存，已知限制） |
| 配置越界 | ✅ | 39 组 set/patch 全部 clamp；scheduler 非法 mode/负数等明确拒绝；修复后 NaN 也被收敛 |

## 7. P7 破坏性场景

| 场景 | 结果 | 证据 |
| --- | --- | --- |
| 篡改隔离区清单（穿越/绝对路径/系统目标/junction） | ✅ 6/6 | restore/purge 全部拒绝，外部 sentinel/System32 零写入 |
| 伪造路径（越界/非辖区/`..`/受保护） | ✅ 5/5 | 引擎标记 protected；绕过标记直送仅合法项删除 |
| 只读目录/失败可读 | ✅ 3/3 | 锁定目录 failed=1，可读，不崩溃 |
| 低空间模拟（隔离配额/恢复冲突） | ✅ 6/6 | 配额上限 error 可读、源文件保留、既有项可恢复 |
| 隔离区损坏（截断/垃圾 manifest/manifest 为目录） | ✅ 修复后 fail-closed | 修复后：截断恢复不删清单外文件；manifest 为目录 list 降级、restore 拒绝、文件不误删；回归测试覆盖 |

## 8. 缺陷清单与修复

| # | 严重度 | 缺陷 | 修复 | 回归 |
| --- | --- | --- | --- | --- |
| D1 | **高（数据丢失）** | 隔离清单被截断后 restore 有效项会递归删除同会话**未入清单的隔离文件** | `restore` 删会话目录前检查清单外文件；purge 全量也 fail-closed 保留清单外文件 | `tests/quarantine.test.ts` 3 条；P7 复跑隔离文件保留 |
| D2 | 中 | v2 包失败安装/重复安装后 `plugins/.staging` 残留，且重启不清理；根因 `PluginManagerService` 未 inject `executor`，cleanup 异常被吞 | `static inject` 增加 `executor` | 新增 workshop-api 回归：失败/重复安装 + 重启 staging=0 |
| D3 | 中 | `skipIfInUse` 在规则中声明（247/395）但代码从不读取；目录/clear 目标不会因进程占用跳过 | rule-pack 把标志透传到 item.meta；补偿链检查运行进程 exe/命令行是否位于目标内（5s→1.5s 缓存） | `tests/in-use.test.ts` 新增占用→跳过→退出→成功 |
| D4 | 低 | manifest 被替换为目录时 list/purge/restore 抛 EISDIR | `readManifest` fail-closed 返回空清单并告警 | quarantine 新增测试 |
| D5 | 低 | 清单重复条目导致 purge removed 重复计数（1 文件计 5） | purge 按真实 storedPath 去重计数 | quarantine 新增测试 |
| D6 | 低 | 取消的清理在 history/sessions 记为 `done` | `finishSession` 支持 interrupted；cleaner 取消时传 interrupted | sessions 新增测试 |
| D7 | 低 | scheduler NaN 计划被接受并落盘 null | Config 用 `Schema.transform` 收敛 NaN/越界到有限值 | scheduler-catchup 新增测试 |
| D8 | 低 | `duplicateMaxCandidates`/`clean.budget` 只有下限，超大值可持久化 | settings sanitize 增加上限 clamp | state 测试扩展 |

## 9. 未覆盖项与限制

- **非管理员**：`runas /trustlevel:0x20000` 在本机无法执行（连 echo 都失败），未创建标准用户；非管理员权限提示仅由代码/既有测试与管理员路径间接验证。
- **真实回收站模式**：P3/P7 为避免把测试文件投入真实回收站，使用 `forceQuarantine` 与临时隔离区；回收站实际删除/恢复未在本轮重测。
- **真实磁盘满 ENOSPC**：未填满真实磁盘（禁止）；用隔离区配额上限 + 恢复目标冲突代理，属低空间行为而非真实 ENOSPC。
- **真实 Windows symlink**：无创建特权，使用 junction 等价路径；跨卷 EXDEV、quarantineFallback 回退未覆盖。
- **P7-5/P3-7 脚本断言**：子代理脚本的若干断言编码了“修复前缺陷”（如期望孤儿文件被删、取消会话 done），修复后这些断言失败属**预期**；以新增单测与 P7 文件保留证据为准。
- **P4 测试脚本**：S6 两条“根因定位”诊断断言仍按旧缺陷取证，故脚本显示 5/6；产品缺陷数 0，staging 回归测试与 P4 检查均证明已修复。
- 真实 Electron 窗口/托盘、依赖下载安装、worker customClean、远程市场、并发大数据量压力未覆盖。

## 10. 证据路径

- 安装/升级：`.run/rmtest-upgrade-result.json`、`rmtest-install-fresh.log`、`rmtest-install-fresh.png`（截图已复制到上表路径）
- P2/P6/P8：`.run/rmtest-p2.json`、`rmtest-p6.json`、`rmtest-p8.json`
- P3/P7：`.run/rmtest-p3.json`、`rmtest-p7.json`、`rmtest-p3-after.log`、`rmtest-p7-after2.log`
- P4：`.run/rmtest-p4.json`、`rmtest-p4-after.log`
- P5：`.run/rmtest-ai-models.json`、`rmtest-ai-advisor.log`、`rmtest-ai-workshop.log`
- 回归测试：`tests/quarantine.test.ts`、`sessions.test.ts`、`workshop-api.test.ts`、`in-use.test.ts`、`state.test.ts`、`scheduler-catchup.test.ts`
