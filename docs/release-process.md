# 发布流程（每次更新必须有说明）

> 目标：用户/评审能看到**每个版本改了什么**，而不是只有一个版本号。

## 必做清单

1. **版本号**：同步 `package.json`（根与各 workspace 包）与 `packages/core/src/kernel.ts` 的 `APP_VERSION`；内置插件版本变化时同步插件 `package.json` 与入口 `version`，再运行 `pnpm plugins:generate`；
2. **更新说明**：新增 `docs/release-notes-vX.Y.Z.md`，写清：
   - 新增/改进/修复；
   - 兼容性与升级注意事项；
   - 验证结果（类型检查、测试数、构建、基准）；
   - 已知限制；
3. **Changelog**：在根目录 [CHANGELOG.md](../CHANGELOG.md) 追加 vX.Y.Z 摘要，并链接更新说明；
4. **文档同步**：README 版本/统计、架构、威胁模型、测试计划、论文大纲、导师简报、基准文档。数字先 `pnpm facts`，再按事实表修改；
5. **验证**（在 Windows 上执行完整门禁）：
   ```bash
   pnpm typecheck
   pnpm typecheck:ui
   pnpm facts && pnpm docs:check
   pnpm sdk:check && pnpm test:sdk
   pnpm plugins:check && pnpm test:plugins
   pnpm test
   pnpm test:windows        # 涉及平台/原生改动时必跑
   pnpm build
   pnpm build:desktop       # 涉及桌面/原生打包时必跑
   pnpm bench:logging       # 涉及日志时
   pnpm bench               # 发布说明引用性能时；会覆盖 docs/benchmark.md
   ```
6. **发布包**：`node scripts/package-release.mjs --intro`，压缩为 `CordClean-vX.Y.Z.zip`；确认包内包含 `sdk/generated/*` 与 Windows 原生产物（如发布目标包含桌面版）；
7. **提交**：提交信息包含版本与更新摘要；
8. **Tag**：annotated tag，消息写本次更新摘要 + 更新说明路径。CI runner 或脚本创建 tag 前必须配置 `user.name` / `user.email`，否则 `git tag -a` 会静默失败：
   ```bash
   git config user.name "github-actions[bot]"
   git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
   git tag -a vX.Y.Z -m "CordClean vX.Y.Z：本次更新摘要（详见 docs/release-notes-vX.Y.Z.md）"
   ```
9. **推送**：`git push origin main`、`git push origin refs/tags/vX.Y.Z`；
10. **GitHub Release**：以 tag 创建 Release，正文使用 `docs/release-notes-vX.Y.Z.md`；发布资产重跑时必须幂等（已存在 tag/Release 时不重复创建，失败要显式报错）；
11. **清理旧版本**：删除本地旧版本发布目录与 zip，只保留最新版本（Git 历史与 tag 不删除）；
12. **确认 CI**：GitHub Actions 的 `CI` 与 `Release assets` 通过后再宣布发布完成。当前门禁顺序：原生构建 → UI → facts/docs:check → sdk:check/test:sdk → plugins:check → typecheck/typecheck:ui → test:windows → 全量测试 → Electron ABI 重建 + build:desktop + 断言 `.node`。

## 版本与分支

- 版本号遵循语义化版本；本项目当前 `0.x` 阶段，功能更新升 minor，兼容性修复升 patch；
- 发布从 `release/vX.Y.Z` 分支经 PR 合入 `main`，合并后再打 tag；不要直接在 `main` 上堆发布提交；
- tag 指向发布提交，不改写已推送历史；
- 更新说明与 CHANGELOG 随代码一起提交，禁止“只打 tag 不写说明”。

## 本仓库约定

- `docs/release-notes-v0.6.0.md` ～ `docs/release-notes-v0.11.0.md` 已按此流程补齐；
- 每次更新说明至少包含：**变更内容、验证结果、兼容/升级、已知限制**；
- 生成物（`packages/core/src/manifest.ts`、`sdk/generated/*`、`docs/project-facts.*`）只由命令生成，发布提交中不得手改；
- 历史快照文档（`release-notes-*`、`verification/*`、`defect-log.md`）不回改正文；需要说明当前口径时，只更新明确标注的“当前口径”行；
- 性能数字必须带快照日期、代码版本、commit 与环境。v0.7.1 ～ v0.11.0 均未重跑 `pnpm bench`，`docs/benchmark.md` 仍是 v0.6.10 快照；引用时写“v0.6.10 实测”，不要写成当前版本实测。
- 涉及删除票据/账本或扫描范围分权时，发布前需额外确认 `test:ticket-ledger` 类用例与 `tests/analysis-root-separation.test.ts` 通过；`audit/ticket-consumed.jsonl` 属于运行时数据，不进入发布包；
- 涉及插件页面或壳层导航时，发布前需确认 `tests/plugin-nav.test.ts`、`tests/shell-composition.test.ts` 通过，并在 Electron E2E 里复核「侧边栏插件页面入口 → 主内容区 iframe → 禁用后入口移除」这条链路。
