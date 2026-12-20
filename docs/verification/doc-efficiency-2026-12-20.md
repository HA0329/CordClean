# 文档单一来源与工程效率验证记录（2026-12-20 / v0.27.0）

> 主题：落实“文档/工程效率反内卷”。目标：版本/事实变化时不再手工同步十几份文档；用单一来源、自动标记与只读门禁消除重复劳动和漂移。

## 1. 交付物

- `scripts/doc-markers.ts`：标记正则（camelCase token）、`DOC_SYNC_FILES`（16 个当前口径文档）、`buildDocTokens`（17 个 token）、`replaceDocMarkers`（只改标记内部、未知 token 报错）、`stripDocMarkers`；
- `scripts/sync-docs.ts`：`pnpm docs:sync` / `pnpm docs:sync:check`；版本一致性先校验（package.json vs docs/project-facts.json）；
- `scripts/bump-version.mjs`：`pnpm version:bump X.Y.Z`，串联版本源 → facts → SDK → 12 个内置 worker 产物 → docs 标记；
- `scripts/check-docs.mjs`：读取时剥离 cc 标记，保留旧口径检查；
- `package.json`：新增 `docs:sync` / `docs:sync:check` / `version:bump`；`verify:checks` 加入 `docs:sync:check`；
- 文档：`docs/doc-single-source.md` 新增；`docs/release-process.md` / `CONTRIBUTING.md` / `README.md` 更新工作流与入口；
- 测试：`tests/doc-sync.test.ts`（3 用例）——新增测试后 facts 由 147 文件/1210 用例自动变为 **148 文件/1213 用例**，docs:sync 自动更新 113 处标记（见“狗粮闭环”）。

## 2. 狗粮闭环（实际执行）

1. 迁移前：当前文档中手工版本/计数共 **86 处**替换为 cc 标记（覆盖 README、CONTRIBUTING、architecture、thesis-outline、benchmark、ai-prompts、proposal-alignment、plugin-authoring、rules-report、current-baseline 当前状态行、mentor-brief 三个 HTML）；README 顶部跨版本长摘要删除并改成 `latestReleaseBlock` 自动块；mentor-brief 的 `data-count` 静态副本移除，05-script 改为读取标记文本。
2. `pnpm docs:sync` → 49 处（首次）→ 修复 camelCase 正则后 **113 处标记 / 16 文档**与当前 facts 一致；`docs:check` 通过；`docs:sync:check` 通过。
3. 新增 `tests/doc-sync.test.ts` 3 用例：
   - `pnpm facts`：12 plugins / 38 tasks / 83 RPC / **148 files / 1213 cases** / 395 rules；
   - `pnpm docs:sync`：5 个文件自动更新（测试数由 147/1210 → 148/1213），未手改任何文档数字；
   - `docs:check` 通过（事实表/论文/导师简报等全部与 148/1213 对齐）。
4. `pnpm version:bump 0.27.0`：从 0.26.2 自动升版：
   - 更新根 + 7 个 workspace package.json（apps/desktop, apps/web, packages/core, host, shared, ui, utils）；
   - `packages/core/src/kernel.ts` 的 APP_VERSION；`tests/workshop-runtime-test.test.ts` 的 VERSION；
   - `pnpm facts` → `pnpm sdk:generate` → `pnpm plugins:generate`（12 个 worker 产物）→ `pnpm docs:sync`（11 个文件 / 113 处标记更新为 0.27.0）；
   - 随后的 `docs:check`、`docs:sync:check`、`typecheck` 通过。

## 3. 验证结果

| 项目 | 结果 |
| --- | --- |
| `pnpm docs:sync:check` | 通过：113 处标记 / 16 个当前口径文档与 package.json + facts 一致 |
| `pnpm verify:checks` | 通过（facts:check / docs:check / docs:sync:check / sdk:check / test:sdk / plugins:check / product:baseline:check / ui:layout:check） |
| `pnpm docs:check` | 通过（23 个文件；facts 12 插件 / 38 任务 / 83 RPC / 148 测试文件 / 1213 用例 / 395 规则） |
| `pnpm typecheck` / `typecheck:ui` | 两者均通过 |
| 新增 `tests/doc-sync.test.ts` | 3/3 通过 |
| 全量 vitest | **147 文件全部通过；1204 passed / 5 skipped（1209 执行）**（facts 148 文件含 SDK 测试） |
| `pnpm build` / Electron E2E | 通过；12 个 builtin-workers 复制；E2E 7 页面/侧边栏/扫描全链路/0 JS 异常 |
| facts | **148 文件 / 1213 用例 / 12 插件 / 38 任务 / 83 RPC / 395 规则** |
| 版本/标签/源码包 | 版本 **0.27.0**；标签/源码包见最终交付（未推送远端） |

## 4. 仍手工 / 未自动化（边界）

- release notes、CHANGELOG 摘要、验证记录、README 文档索引中的历史链接仍人工写；
- 未纳入 facts 的派生展示值（默认装载 35 类/344 条、默认勾选 16 类/178 条、deepOnly 51 条、416 候选根、76 缺陷、历史耗时等）仍为静态文字；未来频繁变动应先将派生量加入 facts；
- `docs/current-baseline.md` 的 §11–§20 历史章节不加标记；`check-docs.mjs` 仍保留旧版手工 STALE_CLAIMS，后续可继续迁移为动态校验；
- 文档标记只处理清单内文件的 HTML 注释标记，不解析代码块中的示例文本；不支持嵌套标记。

## 5. 复现命令

```powershell
pnpm docs:sync:check
pnpm verify:checks
pnpm exec vitest run tests/doc-sync.test.ts
pnpm exec vitest run --reporter=dot
```
