# CordClean v0.31.1 发布说明

> 发布日期：2026-12-20 · 主题：**修正布局审计测试窗口黑块假象**。本版只修测试工具/测试窗口控制（`CORDCLEAN_E2E_HIDDEN`）与相关文档；CordClean 产品 UI、清理/沙箱行为、RPC（仍 84）均无功能变更。

## 一、用户反馈

用户在收尾检测期间多次看到 CordClean 窗口右侧/底部出现形状不一的黑色区域，并提供了截图：原生窗口 1306×873，应用内容只占左侧 600px，右侧是约 `#0b0f16` 的深色空白。

## 二、根因（测试工具假象，不是产品 UI 缺陷）

- 根因在 v0.31.0 新增的 `scripts/e2e-layout-audit.mjs`：它在**可见的** Electron 窗口（默认约 1320×880、内容宽约 1304px）中调用 CDP `Emulation.setDeviceMetricsOverride({ width: 960/600, height: 900 })` 模拟窄视口。
- CDP device metrics 只改变渲染页面的布局视口，不改变原生窗口表面。Chromium 只绘制模拟视口区域，剩余原生表面未绘制，露出 `BrowserWindow.backgroundColor`（`#0b0f16`）。截图内容恰好在 x=600 处截断，与 `light-narrow/clean` 状态完全吻合。
- 形状各异是因为脚本循环宽度 1304/960/600 与高度 841/800/900 五种模式；多次运行（含收尾重复审计）导致用户多次看到。
- **为什么当时没发现**：我只看了 `Page.captureScreenshot` 返回的模拟 viewport 图像（600×900，不含黑块），没有检查真实原生窗口的桌面呈现，忽略了 CDP Emulation 在可见窗口上的副作用。这是我的验收方法缺陷。
- 正常 `e2e-ui.mjs` 不使用 Emulation；`verify-clean-ui.mjs` 使用无头隐藏 Edge；因此该黑块只可能出现在布局审计窗口。

## 三、修正内容

1. `apps/desktop/src/main.ts`：新增仅测试使用的 `CORDCLEAN_E2E_HIDDEN=1`。设置时 BrowserWindow 置于屏幕外（x/y=-32000）、`opacity:0`、`skipTaskbar:true`，`ready-to-show` 后用 `showInactive()` 保持真实绘制表面供 CDP 截图；**正常启动（未设置该 env）走原来的 `show()`，行为不变**。
2. `scripts/e2e-layout-audit.mjs`：
   - 启动 Electron 时强制传入 `CORDCLEAN_E2E_HIDDEN=1`，用户桌面不再出现测试窗口或黑块；
   - 审计结束调用 `Emulation.clearDeviceMetricsOverride` 清理模拟；
   - 隐藏窗口下等待侧栏宽度落定再断言（避免 CSS 过渡尚未推进导致偶发 232px）；
   - 脚本头注释与文档明确：**960 / 600 是 CDP Web viewport 模拟，不是原生窗口尺寸**——Electron 桌面壳 `minWidth:1080`，实际原生窗口不会缩到 600px；之前把它说成“真实 600px 窄窗”不准确。
3. 文档修正：`docs/ui-design-system.md` §11、`docs/verification/ui-dsh-components-2026-12-20.md`（新增 §5.3 事件复盘）与 `docs/release-notes-v0.31.0.md` 更正说明；明确 35 状态审计仍有效，但窄屏口径是 Web viewport 模拟，桌面原生窗口验证以默认内容宽 1304 为准。
4. 没有修改 `verify-clean-ui.mjs`（它用 `--headless=new` + `windowsHide`，不显示窗口）；没有改动产品 UI 样式或组件。

## 四、验证

- 修正后运行 `node scripts/e2e-layout-audit.mjs --shots .run/layout-audit`：35 个页面状态 + 宽/窄弹窗全部通过（0 违规、0 页面 JS 错误）；隐藏窗口下 `Page.captureScreenshot` 仍可正常截图。
- 审计运行期间对真实桌面截屏：桌面上没有 CordClean 测试窗口（无黑块）；`CORDCLEAN_E2E_HIDDEN=1` 的窗口移到屏外并 opacity=0，只保留供渲染/截图用的表面。
- `node scripts/e2e-ui.mjs`（正常可见窗口）通过：7 页、退出确认、插件本地化详情 R28 弹窗、iframe、上下文检查、真实扫描、主题与侧栏交互。
- `pnpm typecheck`、`pnpm typecheck:ui`、`pnpm verify:checks`、`pnpm build` 通过；全量 Vitest：**152 个测试文件通过；1246 passed / 5 skipped（1251 executed）**；facts 仍 **153 文件 / 1255 用例 / 12 插件 / 38 任务 / 84 RPC / 395 规则**（仅测试与文档/窗口控制变化，无新增用例）。
- **口径更正**：960/600 两档是响应式 CSS 的 Web viewport 模拟，不是 Electron 原生窗口宽度；原生桌面窗口受 `minWidth:1080` 约束。除测试窗口控制外产品功能未变。

## 五、影响与兼容性

- 正常 `pnpm dev:desktop` / `pnpm start:desktop` / 打包后的桌面应用不设置 `CORDCLEAN_E2E_HIDDEN`，窗口显示逻辑与 v0.31.0 相同。
- `CORDCLEAN_E2E_HIDDEN` 仅用于内部布局审计；不是用户选项，不写入设置。
- 无新增 RPC（仍 84）、无新权限、无清理/沙箱变更。

## 六、已知限制 / 教训

- 涉及 CDP `Emulation` 或改变视口的测试必须在与用户隔离的隐藏窗口运行，且同时检查原生窗口呈现，不能只看 viewport 截图；该约定已写入 `scripts/e2e-layout-audit.mjs` 头注释与验证记录。
- 当前布局审计的 960/600 档仍不能证明 Electron 原生窗口在那些宽度的表现（原生窗口不可达）；桌面原生只覆盖默认 1304 宽，Web 响应式覆盖更窄视口。若需要原生最小宽度（1080）实测，后续可单独用真实窗口边界检查。
