# CordClean v0.18.0 发布说明

> 发布日期：2026-12-15<br>
> 主题：**安装入口闸门 + 自动化校验加固**<br>
> 背景：v0.17.0 完成了自动派生项目基线与提示词/工坊上下文覆盖；v0.18.0 按"先低风险自动化校验加固、再 Worker-first、最后 OS 隔离评估"的顺序，先完成 P0：修复已发现的真实漂移、补齐生成物/CI 门禁，并给所有插件安装入口加上 RPC 级权限确认与静态校验闸门。**本轮不改变插件运行时权限模型，不是 OS 沙箱。**

## 一、修复真实漂移

### 1. 规则数文案 `271 → 265`

- `scripts/plugins/builtin-plugins.json` 中 `rule-pack` 描述由 `catalog 28 类/271 条 + extra 9 类/130 条` 修正为 `catalog 28 类/265 条 + extra 9 类/130 条`，并通过 `pnpm plugins:generate` 重新生成 `packages/core/src/manifest.ts`；
- `packages/plugins/rule-pack/rules/extra.json` 的描述去掉硬编码数字（改为"在基础规则上补充的常见应用缓存规则"），避免以后再次漂移；
- 实际口径始终来自规则 JSON 与 `docs/project-facts.json`：**catalog 28 类 / 265 条 + extra 9 类 / 130 条 = 37 类 / 395 条**。

### 2. `docs:check` 从 16 个检查文件扩展到 22 个

新增检查文件：`scripts/plugins/builtin-plugins.json`、`packages/core/src/manifest.ts`、`packages/plugins/rule-pack/rules/extra.json`、`docs/plugin-authoring.md`、`docs/rules-report.md`、`docs/project-facts.md`。新增检查点（规则数全部从 `facts.rules` 派生）：

- `builtin-plugins.json` 与生成的 `manifest.ts` 的 `rule-pack` 描述必须含 `catalog 28 类/265 条` 与 `extra 9 类/130 条`，且 manifest 必须含与 JSON 完全一致的 description（防止漏生成/手改）；
- `extra.json` 若写 `N 条基础规则`，`N` 必须等于 `catalogRules`；
- README、architecture、plugin-authoring、rules-report、current-baseline、project-facts 等当前文档必须使用事实表口径的规则数；
- 当前口径 10 个文件禁止旧口径 `271 条` / `401 条`（历史 release notes / verification / CHANGELOG 不检查）。

反向验证：临时把 builtin JSON 改回 271、或把 extra.json 改回"271 条基础规则"，`pnpm docs:check` 均以退出码 1 失败并指出具体文件/期望值；恢复后通过。

### 3. `check-product-baseline.mjs` 的 CRLF 缺陷修复

- 旧实现用 `/^  \{\n...^  \},?$/gm` 解析 `manifest.ts`；Windows 检出/编辑器把该文件写成 CRLF 时匹配 0 条，导致 12 个插件全部误报 `missing from core manifest`；
- 现在统一 `\r\n?` → `\n` 后再解析，保留原有全部检查（manifest ↔ package.json ↔ 运行时版本、重复 id、数量一致、authoring 旧 schemastery pin、benchmark 历史快照告警），并导出 `checkProductBaseline()` 供测试复用；
- 新增 `tests/product-baseline.test.ts`（7 个用例）：LF/CRLF fixture、版本漂移/缺失/多余清单项、重复 id + 数量不一致、authoring 旧 pin、benchmark 仅告警、真实仓库 CLI 检查（通过真实子进程调用）。

### 4. CI 门禁补齐

`.github/workflows/ci.yml` 调整：

- `Project facts` 步骤由 `pnpm facts` 改为 **`pnpm facts:check`**（只读校验，不用生成覆盖未提交的漂移）；
- 新增 `Product baseline`（`pnpm product:baseline:check`）与 `UI layout rules`（`pnpm ui:layout:check`）；
- 保留 `docs:check`、`sdk:check`、`test:sdk`、`plugins:check`、`typecheck`、`typecheck:ui`、`test:windows`、全量 vitest 与桌面构建步骤。

新增 `pnpm verify:checks` 本地一键静态门禁：

```bash
pnpm facts:check && pnpm docs:check && pnpm sdk:check && pnpm test:sdk && pnpm plugins:check && pnpm product:baseline:check && pnpm ui:layout:check
```

## 二、`facts:check`：生成物新鲜度门禁

`scripts/collect-facts.ts` 新增 `--check`（`pnpm facts:check`）：

- **只读**，不写任何文件；
- 计算当前 facts、派生基线与 Markdown 后，与已提交文件比较：
  - `docs/project-facts.json`：忽略每次都会变化的 `generatedAt` / `commit`，其余字段深比较；
  - `packages/shared/src/project-baseline.generated.json`：完整深比较；
  - `docs/project-facts.md`：忽略 `> 生成时间：` 行后逐行比较；
- 不一致时打印具体字段/行差异并 exit 1，提示运行 `pnpm facts`；一致时输出通过信息；
- 默认 `pnpm facts` 的写入顺序、内容与日志保持不变。

反向验证：改坏 `project-facts.json.tasks`、`baseline.facts.testCases`、`project-facts.md` 一行、或删除 Markdown，`facts:check` 均以退出码 1 报出具体差异且不回写；还原后通过。

## 三、安装入口闸门

### 1. RPC 强制权限确认

| RPC | 变更 |
| --- | --- |
| `plugins/install-package` | 新增必填 `acknowledgePermissions: boolean`；非 `true` 时在落盘前拒绝 |
| `plugins/install-native` | 新增必填 `acknowledgePermissions: boolean`；非 `true` 时在 import 前拒绝 |
| `plugins/install` | 新增必填 `acknowledgePermissions: boolean`；非 `true` 时在 import 前拒绝 |
| `ai/plugin/install` | 单文件路径此前只对 package 路径强制确认；现在 **package 与单文件路径都要求** `acknowledgePermissions: true` |

- 参数类型已在 `packages/shared/src/rpc.ts` 更新（`plugins/install*` 三个方法为必填；`ai/plugin/install` 类型仍可选但运行时必填），`packages/host/src/validation.ts` 接受该字段，`packages/host/src/api.ts` 用统一 `requireInstallAcknowledgement()` 在 handler 入口拒绝；SDK 生成物已重新生成；
- RPC 层拒绝发生在写文件、暂存、`import()` 之前；`tests/plugin-package-api.test.ts`、`tests/workshop-api.test.ts` 覆盖"未确认 → 拒绝且不落盘"。

### 2. 单文件安装的静态校验

- `plugins/install`（旧式 worker 单文件）在 `import()` 前用 `validatePluginCode(code, {}, 'worker')` 校验；
- `plugins/install-native`（原生 Cordis 单文件）在 `import()` 前用 `validatePluginCode(code, {}, 'native')` 校验，且只接受原生 Cordis 契约（`apply(ctx)` 等）；此前该 RPC 直接 import 执行，无静态校验；
- 校验失败直接拒绝，危险代码不会被执行；`tests/plugin-package-api.test.ts` 用带顶层副作用 + `rmSync` 的 fixture 验证"静态校验先于 import"（标记位未被置位）；
- AI 工坊路径原本已在写文件/加载前调用同一套 `validatePluginCode` / `validateAiPluginPackage`；本轮继续复用同一契约。

### 3. 静态契约禁止 `eval` / `new Function`

- `packages/shared/src/plugin-code.ts` 的 `FORBIDDEN` 新增 `eval(...)` / `new Function(...)`；
- 覆盖 AI 工坊生成、宿主安装前校验、全包审计、testkit 与 `checkPluginSource` 调用方；
- `tests/plugin-workshop-contract.test.ts` 新增拒绝用例；
- 这仍是静态文本/形状检查：无法拦截字符串拼接、编码/动态生成代码等绕过，不构成沙箱。

### 4. UI 审阅确认与工坊静态报告闸门

- 「插件」页 v2 插件包弹窗：审阅清单/权限/警告后，必须勾选"我已阅读上述清单、权限与来源，确认安装"；未勾选时安装按钮禁用，`installPluginPackage` 传入 `acknowledgePermissions: true`；
- 「添加本地插件」弹窗：新增审阅确认勾选，未勾选时"加载插件"按钮禁用；文案更新为旧式 worker 的 `setup()` 契约与静态校验说明；
- AI 工坊 `installGate` 新增 `staticStatus`：本地静态检查报告为 `blocked`（存在错误级发现，如 `eval`、子进程、直接写删等）时禁用安装按钮并给出原因；`attention` 仅告警，仍需"已阅读清单与代码"确认；
- `AiView`/`AiWorkshopView` 的 `installAiPlugin` 调用已传 `acknowledgePermissions: true`；`scripts/e2e-ui.mjs` 的临时插件包安装同步传入确认参数，并在启动时重置持久化的侧边栏折叠/页面偏好，避免上次运行遗留的折叠态导致侧边栏断言假失败。

### 5. 测试与文档

- 新增/更新测试：`tests/plugin-package-api.test.ts`（install-package 确认、install-native 确认 + 静态校验、旧式 worker 入口确认 + 静态校验）、`tests/workshop-api.test.ts`（AI 单文件缺确认拒绝 + 既有用例补确认）、`tests/plugin-workshop-contract.test.ts`（eval/new Function）、`tests/ai-workshop-view-model.test.ts`（`installGate` 静态 blocked）、`tests/product-baseline.test.ts`（CRLF 回归）；
- 更新文档：`docs/plugin-package-v2.md`、`docs/threat-model.md`、`docs/plugin-testkit.md`、`docs/plugin-usage.md`、`docs/current-baseline.md`、`docs/ai-prompts.md`、`docs/proposal-alignment.md`（D17）、`docs/release-process.md`、README、导师简报版本与统计。

## 四、兼容性与升级注意

- **RPC 破坏性变更**：`plugins/install`、`plugins/install-native`、`plugins/install-package` 的调用方必须显式传 `acknowledgePermissions: true`；`ai/plugin/install` 单文件路径也必须传。仓库内 UI、E2E、测试、SDK 生成物已同步；外部脚本/SDK 调用方需按新参数升级。
- **`plugins/install-native` 收紧**：只接受满足原生 Cordis 契约的单文件（`apply(ctx)` + `name` 等）；旧式 worker 单文件请走 `plugins/install`，工坊 v2 包请走 `plugins/install-package` / `ai/plugin/install`。
- **静态契约收紧**：外部插件源码中的 `eval` / `new Function` 会被拒绝；已有依赖动态代码执行的第三方插件需改用宿主服务或显式静态代码。
- **不改变的部分**：删除安全链、清理引擎、设置/数据格式、RPC 方法数量（仍 82）、规则条数（395）、提示词契约版本（AI 顾问 5 / 工坊上下文 schema 5）；native 插件仍在宿主进程内运行，legacy worker 仍只有 JS 层能力守卫；没有新增运行时沙箱。
- **生成物**：`docs/project-facts.*`、`packages/shared/src/project-baseline.generated.json`、SDK 生成物已重新生成；改代码/测试/版本后运行 `pnpm facts`；改 RPC/共享契约后运行 `pnpm sdk:generate`；提交前跑 `pnpm verify:checks`。

## 五、验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm facts` / `pnpm facts:check` | 12 插件 / 38 任务 / 82 RPC / **141 测试文件 / 1167 用例** / 395 规则；`facts:check` 通过 |
| `pnpm docs:check` | 通过（**22 个检查文件**）；新增规则数口径/旧口径禁止/安装文档口径检查 |
| `pnpm verify:checks` | 通过（facts:check / docs:check / sdk:check / test:sdk / plugins:check / product:baseline:check / ui:layout:check） |
| `pnpm typecheck` / `pnpm typecheck:ui` | 通过（含新增/更新测试） |
| 定向回归 | 插件包 RPC 9 用例、工坊 API 8 用例、插件契约 10 用例、工坊视图模型 23 用例、v2 端到端 4 用例、product baseline 7 用例通过（其余见全量） |
| 全量串行测试 | **140 文件：1158 通过 / 5 平台跳过（合计 1163 个执行用例）**；另有生成器配置 4 个用例计入 facts（141 文件 / 1167 用例） |
| `pnpm build` | 通过（UI + Electron 主进程） |
| Electron E2E | 7 页面、临时 v2 插件侧边栏入口→iframe→禁用移除、扫描全链路（416 项 / 7 任务 / 520.9 MB）、侧边栏折叠/搜索/快捷键通过；项目版本 0.18.0；无 JS 异常 |
| 反向验证 | ① builtin JSON 265→271：`docs:check` exit 1，报出规则数缺失/manifest 不一致/旧口径；② extra.json 改回"271 条基础规则"：`docs:check` exit 1；③ `facts:check` 改坏 fields/MD/删文件：exit 1 并报具体字段/行；④ product baseline：CRLF fixture 覆盖，修复前 12 插件全报 missing、修复后通过 |
| `git diff --check` | 通过；工作区无临时日志/截图残留 |

> 环境说明：本机 PATH 中 Git 的 GNU `whoami.exe` 排在 `C:\Windows\System32` 之前时，`tests/windows-platform-integration.test.ts` 的 2 个 SID 用例会因 GNU 版 `whoami` 不支持 `/user`/`/groups` 而失败（同时日志出现 `whoami: extra operand '/groups'` 噪音）。把 `C:\Windows\System32` 置于 PATH 前部后 5/5 通过、全量 140 文件全绿；这是测试环境差异，不是本轮代码回归，CI 的 windows-latest 默认系统 PATH 不受影响。

## 六、已知限制（未变，禁止夸大）

- **native Cordis 包插件仍在宿主进程内运行**，拥有完整 Node/Cordis 权限；v0.18.0 的确认/静态校验/UI 闸门只提高"误装与明显危险代码"的门槛，**不是运行时沙箱**；
- `plugins/install*` 的静态校验发生在 import 前，但通过校验的代码仍会在宿主进程/worker 中执行；`eval`/`new Function` 被禁止，但字符串拼接、编码、动态生成代码等仍可能绕过文本/形状检查；
- 安装后磁盘文件被外部修改的场景仍依赖启用前复核/持久化加载路径；本轮未引入 OS 级运行时强制；
- native Worker-first + OS 级隔离仍属下一阶段；签名包、发布者信任、插件市场仍不做；
- 旧版 worker 插件只在 worker 线程内运行并有 JS 层守卫，仍不是 OS 沙箱；AI 工坊依赖安装仍以宿主用户权限执行（`--ignore-scripts` 只阻止安装期脚本）。

## 七、下一步

按已确认的路线继续：

1. 外部 native 插件（cleaner/widget/active）Worker-first / 独立进程化：内置 12 插件与 desktop/integration 保持同进程；宿主保持唯一删除入口；通过 RPC façade 代理服务；
2. Windows OS 级隔离可行性 spike：独立子进程 + Job Object + 受限令牌/Low IL/ACL 写边界，参考 DSH Windows ACL 实现，明确写/读/网络/资源残余边界，不承诺完整 OS 沙箱。
