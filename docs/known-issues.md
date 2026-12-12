# 已知问题（环境/工具链）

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

## 2026-12-12：`skipIfInUse` 仍依赖 PowerShell/WMI

**现象**：规则级 `skipIfInUse` 通过 `powershell.exe` 的 `Get-CimInstance Win32_Process` 获取进程列表。PowerShell 被组策略禁用、WMI 服务损坏或命令超时时，探测结果为 `unknown`。

**当前处置**：
- `unknown` 按“可能占用”保守跳过，清理结果文案写“无法确认占用”，不把未知状态当成空闲；
- 执行器一次进程快照（2s TTL）复用，避免逐项拉起 PowerShell；
- 文件项另有 Restart Manager 句柄级快照（2s TTL）；目录仍只做进程级 `skipIfInUse` 与路径/身份复核；
- 若整批 `skipIfInUse` 项都被跳过，先检查 PowerShell/WMI 是否可用，再决定是否临时关闭对应规则。

**限制**：`skipIfInUse` 只匹配进程 executable / command line；文件句柄级检查由独立的 Restart Manager 通道负责，两者不是同一套判定。

## 2026-12-12：`pnpm facts` 的用例数在 Linux/Windows 上相差 3

**现象**：Linux 上 `vitest list` 收集到 995 条，Windows 目标机/CI 为 998 条；Linux 全量运行的实际总数也是 998（3 条仅 Windows 执行的条件用例被跳过）。

**当前口径**：
- 论文、README 与项目事实表统一写 **998**（Windows 目标机口径）；
- 本地 Linux 仅做代码与类型检查，不用 `vitest list` 的结果改写事实表；`pnpm facts` 在 Linux 上会生成 995，属预期平台差异，不要据此改文档；
- `docs:check` 以提交的事实表为准，CI 在 Windows 上重新生成后校验。

**影响**：无功能影响；仅涉及文档计数与本地生成脚本的平台差异。
