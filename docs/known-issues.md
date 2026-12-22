# 已知问题（环境/工具链）

## 当前能力边界（v0.36.0，非环境问题）

v0.28.0 已完成外部 v2 cleaner/widget/active 的 OS 级隔离生产接入；v0.29.0 参照 DeepSeek Harness 的 `dsh-sandbox-windows-acl` / `dsh-win32-process` 加固：world `FILE_DELETE_CHILD` 环境性删除拒绝、先挂起创建后入 Job、ACL 幂等。Windows 默认 os-sandbox 仍**只强制写/删 + Job 边界；读、网络、Node 子进程未隔离，不是完整 OS 沙箱**；helper 缺失/off 回退 worker_threads。v0.30–v0.32 落地 UI 包装器/布局验收、bundle 展示元信息、声明式 list slots 与 JSON bundle patch；v0.33.0 同步 AI 提示词/知识与当前文档；v0.34.0 新增 in-process 电脑信息插件 `system-info`（13 个内置插件 = 12 worker + 1 in-process，默认启用 9），扩展 `overview.system` + `info` 键值渲染（4 个 slot 锚点、5 种渲染类型）；v0.34.1 以真实 DeepSeek API 实机复验两个 AI 插件并修复生成/校验缺陷；v0.35.0 将 `system-info` 升级为 2.0.0：实时运行时长每秒走时、CPU/内存/磁盘每秒采样与趋势、磁盘容量条、系统/硬件/网络/运行时分组（Windows 硬件档案 5 分钟缓存），保留 `rows` 键值回退；v0.36.0 概览改为 4 统计卡一行 + 通栏 `overview.system`（不再重复独立磁盘卡），`defineCleanerPlugin({ contributes })` 支持清理插件只读摘要且进程内回退同样登记，`large-files` 升 2.0.0 并贡献概览大文件摘要。以下为仍然已知且未完成的边界（详见 [current-baseline.md](current-baseline.md)、[os-isolation-runtime.md](os-isolation-runtime.md) 与 [threat-model.md](threat-model.md)）：

- v2 `plugin.json` 的 native Cordis 包插件仍在宿主进程内运行，拥有宿主用户权限；v0.14 全包静态契约、v0.13 testkit 不是运行时沙箱；
- v0.15 Worker 运行时能力守卫（fs/network/subprocess JS 层实际拦截）只覆盖 legacy worker 插件，不能防原生扩展、Node 内部漏洞、CPU/内存耗尽或绕过 JS 层的攻击；
- 增量目录索引仅在 rule-pack 生命周期内存中，依赖文件系统更新目录 mtime/ctime，不缓存清理结果或安全授权；
- 签名包、发布者信任、插件市场未实现且近期不做；
- os-sandbox 读/网络未隔离；Node 子进程仍可创建（继承 Job；受限孙进程 NAMED pipe stdio 可能 EPERM）；硬链接文件对象别名、Everyone/ACL 可写路径等残余未穷尽验收；helper 未签名；父进程死亡 watch 已实现但 v0.29.0 未单独验收；
- 规则 schema v2 版本化不等于规则安全审查；删除仍必须经路径策略、补偿链、执行器复核与用户确认。
- **声明式 slots（v0.32.0；v0.34.0 扩展；v0.35.0 info dashboard）只是受控 list slots**：仅 `overview.cards` / `overview.banners` / `overview.system` / `plugins.header` 四个宿主锚点、`metric/text/list/progress/info` 渲染器（info 的 rows 为最多 24 行键值网格；可选 dashboard 为受校验的 uptime/metrics/disks/groups/note 结构化数据，非法时回退 rows）；不支持任意 Vue/React 组件、`single/keyed/chain/hoc`、Component Factory、store 席位或动态客户端模块；未知 slot/重复 id/非法字段会使插件启用失败。
- **JSON bundle patch（v0.32.0）**：只作用于受信任内置插件行，无 YAML、`!!js`/表达式、`delete`、多 profile、HMR 重组合/回滚或 `bundle.patch.json` 编辑器；外部 v2 插件包不能通过 patch 自动安装/授权/替换模块；用户 overlay 只支持按 id 更新已有受信行。
- **bundle 展示元信息（v0.31.0）**：icon/locale/detail 仅用于展示，不是签名/来源证明；读取失败只产生 diagnostics、不阻止加载；`plugins/bundle` 当前 UI 固定请求 `zh-CN`，`availableLocales` 已返回但尚无语言切换 UI；详情 Markdown 只支持基础语法（无图片/链接）。
- **UI 包装器/布局验收（v0.30–v0.31）**：只为六类高频控件提供包装器，表单/el-option/数字输入/开关/复选框/单选/表格/警告/抽屉等仍直用 Element（全局 token 统一外观）；960/600px 是布局审计 CDP viewport 模拟，不是 Electron 原生窗口尺寸（原生 `minWidth:1080`）；不做像素基线回归/高对比度；审计可见性修正见 [v0.31.1 发布说明](release-notes-v0.31.1.md)。
- **AI 侧（v0.34.1）**：真实模型实机已通过 deep-test 57/57（顾问 + cleaner/widget/active 三类插件 + modify/repairFile/危险需求替代），运行时测试器已覆盖 `contributes.slots` 与 info rows；仍不能保证任意模型/每次生成稳定：本次曾出现“声明了 UI/commands 但未注册处理函数”“误读 live.memory.total”等模型错误，分别靠生成前静态检查重试/知识补齐解决。运行时测试器只校验 resolver 返回定义与 info 基本结构，不验证 metric/list/progress 的所有 UI 形状、页面 JS 执行、展示元数据上限/语义正确性或真实业务效果；生成插件仍需人工审阅与权限确认。AI 工坊仍只生成外部 v2 插件包，不生成官方 bundle patch 或内置插件；顾问分析契约仍 v5、工坊上下文 schema 常量仍 6（内容更新）。实机测试为 Node/tsx 内核 + 真实 worker/os-sandbox 子进程，不含 Electron 界面逐项点击真实模型结果；模型本次未主动填写可选的 `manifest.contributes` 预览 id（运行时不依赖）。
- **电脑信息插件（v0.35.0 / system-info 2.0.0）**：可信 in-process widget（不是 worker/OS 沙箱）；只读 `ctx.system.info()/live()`、Node `os`/`process` 与固定只读 PowerShell/CIM 硬件档案查询（无用户输入、8 秒超时、失败静默降级），不清理/不联网/不写文件。CPU 使用率由相邻 `os.cpus()` 时间片差分计算（总体与各线程百分比；首次/异常回退开机以来均值），保留最多 24 次总体趋势；CPU/内存/磁盘每秒采样；运行时长由宿主按 uptime 锚点本地每秒走时；Windows 物理核心/线程、L2/L3 缓存、GPU、主板/整机与电池档案缓存 5 分钟（失败 10 秒后重试）。**未采集**温度/风扇/实时 GPU 利用率/磁盘介质与健康状态；磁盘容量来自 `statfs`（不扫描目录占用）；硬件档案为首帧后台探测，首个周期先展示系统指标，探测完成后下一轮补齐；独立启停，无配置 UI；禁用后 `overview.system` 为空，磁盘总量/空间紧张告警仍由统计卡与顶部提示显示（v0.36 起独立重复磁盘卡已移除）。
- **大文件扫描插件（v0.36.0 / large-files 2.0.0）**：新增的概览摘要是 worker 内存中的“本次运行最近一次成功扫描”聚合，**不持久化**；重载/重启/禁用后回到“尚未扫描”，不会显示上次会话结果。摘要只统计候选过滤后的“大文件”（阈值、运行库/程序目录排除仍生效）；目录按扫描根相对末两级聚合，不同根同名目录可能合并显示；年龄桶为 ≤30 天、>1 年，其余不单独展示。摘要是展示数据，不改变 Top-N、风险、默认勾选、删除授权或隔离/回收站链路；不扫描全盘目录占用、不读取磁盘健康/介质信息。若条目预算耗尽，摘要标记“达到条目上限”，对应扫描仍按内核完整性规则阻止自动清理。
- **AI 工坊微型 Agent（仅设想）**：[ai-workshop-micro-agent.md](ai-workshop-micro-agent.md) 只是设计讨论稿，未实现工具循环、工作区读取、隔离测试运行器或补丁应用 broker；当前工坊仍是规划→生成→静态审阅→临时环境运行时测试→人工安装的有界流水线。模型/生成物仍需人工审阅与权限确认；本轮只同步了 cleaner 摘要/概览等提示词知识与契约，未重新在线调用真实模型。
- **遗留缺陷（v0.36.2 全面审计，未修）**：旧式外部 `.mjs` 插件（legacy `ExternalPluginProxy`）停用超过 5 分钟被 idle 释放后再次启用，会复用已释放 proxy 的 synthetic，状态显示 active 且任务已注册，但扫描报“插件已卸载”；需要重建 proxy/synthetic，列入下一版。其余审计项与边界见 [质量审计报告](quality-audit-v0.36.2.md)。

## 2026-11-24：PAT HTTPS 推送偶发挂死（本机 GitHub 加速环境）

**现象**：`git push https://<PAT>@github.com/...` 在本机多次出现命令长时间无输出（首次约 6 分钟、后续一次 300 秒被看门狗终止），但远端有时已实际收到推送。

**根因判断（环境）**：
- 本机 GitHub 访问经过 Steam++ 加速器/hosts（`api.github.com`、`release-assets.githubusercontent.com` 等被映射）；
- 默认 schannel 吊销检查失败（`CRYPT_E_NO_REVOCATION_CHECK`），只能用单次 `-c http.sslVerify=false`；
- 加速链路对长时间 HTTPS 上传/响应可能挂起，表现为 git 无进度输出；服务端实际可能已完成。

**当前处置约定**：
1. 每次推送都使用带超时的执行方式（如 `Start-Process` + `WaitForExit(120s)`，超时杀进程），并加
   `-c http.lowSpeedLimit=1000 -c http.lowSpeedTime=30`；
2. **不要盲推**：推送前后用短超时网页/`ls-remote` 核对远端 HEAD（允许 12–20s 超时）；
3. 若网页已显示目标提交，视为推送成功，不重复推；
4. 多提交可合并为一次推送，减少挂起次数；tag 与 main 分两次推（先 tag 后 main，避免 Release 工作流抢建 tag）；
5. 备选方案（未验证）：SSH over 443（`ssh.github.com:443`）需要本机配置 SSH key；或改用 GitHub Desktop/网页上传。
   本机未配置 SSH key，故未在本轮切换。

**最近一次**：2026-11-24 12:38 的推送挂起 300s 被看门狗终止，但网页核对 `d3ebbf7` 已到达远端；
后续提交改用带超时写法并逐次网页核对。

> 该问题只影响本机推送通道，不影响应用运行与 GitHub Actions。
