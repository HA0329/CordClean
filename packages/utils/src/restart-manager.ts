/**
 * Windows Restart Manager 文件占用查询（只读）。
 *
 * 通过系统自带 rstrtmgr.dll 的 Rm* API 查询文件资源占用进程；不结束进程，
 * 不重启服务，也不改变任何系统状态。任何 API/权限/解析错误均返回 unknown，
 * 调用方必须按“可能占用”保守处理。
 */
import { promises as fs } from 'node:fs'
import os from 'node:os'
import nodePath from 'node:path'
import { powershell } from './proc.ts'

export type RestartManagerState = 'busy' | 'clear' | 'unknown'
export interface RestartManagerProcess {
  pid: number
  appName: string
  serviceName?: string
  restartable: boolean
}
export interface RestartManagerResult {
  path: string
  state: RestartManagerState
  processes: RestartManagerProcess[]
  error?: string
}

// 每次 PowerShell 调用都会重新 Add-Type 编译 C# 包装器，固定开销远大于单个文件查询。
// 早期的做法把路径 base64 嵌入 -Command；长路径/大目录会让命令行过长，
// 在 AMSI 扫描时触发 AccessViolationException。现在路径写入临时 JSON 文件，
// -Command 只保留固定脚本，因此不会随待查询文件数量增长。
const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$paths = [IO.File]::ReadAllText('__PATHS_FILE__') | ConvertFrom-Json
$source = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class CordCleanRestartManager {
  [StructLayout(LayoutKind.Sequential)] public struct RM_FILETIME { public uint dwLowDateTime; public uint dwHighDateTime; }
  [StructLayout(LayoutKind.Sequential)] public struct RM_UNIQUE_PROCESS { public int dwProcessId; public RM_FILETIME ProcessStartTime; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct RM_PROCESS_INFO {
    public RM_UNIQUE_PROCESS Process;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string strAppName;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=64)] public string strServiceShortName;
    public uint ApplicationType; public uint AppStatus; public uint TSSessionId;
    [MarshalAs(UnmanagedType.Bool)] public bool bRestartable;
  }
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmStartSession(out uint handle, int flags, string key);
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] static extern int RmRegisterResources(uint handle, uint fileCount, string[] files, uint appCount, IntPtr apps, uint serviceCount, string[] services);
  [DllImport("rstrtmgr.dll")] static extern int RmGetList(uint handle, out uint needed, ref uint count, [In,Out] RM_PROCESS_INFO[] infos, out uint rebootReasons);
  [DllImport("rstrtmgr.dll")] static extern int RmEndSession(uint handle);
  public static object[] Query(string[] paths) {
    var output = new List<object>();
    foreach (var path in paths) {
      uint session = 0; bool started = false;
      var state = "unknown"; var error = "Restart Manager query failed";
      var processes = new List<Dictionary<string, object>>();
      try {
        var key = Guid.NewGuid().ToString("N");
        int rc = RmStartSession(out session, 0, key);
        if (rc != 0) { error = "RmStartSession=" + rc; }
        else {
          started = true;
          rc = RmRegisterResources(session, 1, new string[] { path }, 0, IntPtr.Zero, 0, null);
          if (rc != 0) { error = "RmRegisterResources=" + rc; }
          else {
            uint needed = 0, count = 0, reboot = 0;
            rc = RmGetList(session, out needed, ref count, null, out reboot);
            if (rc == 234 && needed <= 4096) {
              count = needed; var infos = new RM_PROCESS_INFO[(int)count];
              rc = RmGetList(session, out needed, ref count, infos, out reboot);
              if (rc == 0) {
                for (int i=0; i<count; i++) {
                  var item = new Dictionary<string, object>();
                  item.Add("pid", infos[i].Process.dwProcessId);
                  item.Add("appName", infos[i].strAppName ?? "");
                  item.Add("serviceName", infos[i].strServiceShortName ?? "");
                  item.Add("restartable", infos[i].bRestartable);
                  processes.Add(item);
                }
                state = count > 0 ? "busy" : "clear"; error = "";
              } else error = "RmGetList=" + rc;
            } else if (rc == 234) { error = "RmGetList result exceeded safety cap"; }
            else if (rc == 0) { state = "clear"; error = ""; }
            else error = "RmGetList=" + rc;
          }
        }
      } catch (Exception ex) { error = ex.GetType().Name + ": " + ex.Message; }
      finally { if (started) { try { RmEndSession(session); } catch {} } }
      var row = new Dictionary<string, object>();
      row.Add("path", path); row.Add("state", state); row.Add("processes", processes); row.Add("error", error);
      output.Add(row);
    }
    return output.ToArray();
  }
}
'@
Add-Type -TypeDefinition $source -Language CSharp
$result = [CordCleanRestartManager]::Query([string[]]$paths)
ConvertTo-Json -InputObject $result -Depth 6 -Compress
`

function normalizePath(value: string): string {
  return String(value ?? '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
}

/** 解析 PowerShell 输出；不完整/未知字段一律降级 unknown。 */
export function parseRestartManagerResults(raw: string, requestedPaths: readonly string[]): Map<string, RestartManagerResult> {
  const result = new Map<string, RestartManagerResult>()
  let rows: any[] = []
  try {
    const parsed = JSON.parse(String(raw ?? '').trim())
    rows = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? [parsed] : []
  } catch {
    rows = []
  }
  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.path !== 'string') continue
    const path = row.path
    const state: RestartManagerState = row.state === 'busy' || row.state === 'clear' ? row.state : 'unknown'
    const processes = Array.isArray(row.processes) ? row.processes.flatMap((item: any) => {
      const pid = Number(item?.pid)
      if (!Number.isInteger(pid) || pid <= 0) return []
      return [{ pid, appName: String(item.appName ?? '').slice(0, 256), ...(item.serviceName ? { serviceName: String(item.serviceName).slice(0, 64) } : {}), restartable: item.restartable === true }]
    }) : []
    result.set(normalizePath(path), { path, state, processes, ...(row.error ? { error: String(row.error).slice(0, 300) } : {}) })
  }
  for (const path of requestedPaths) {
    const key = normalizePath(path)
    if (!result.has(key)) result.set(key, { path, state: 'unknown', processes: [], error: 'Restart Manager 未返回该文件的结果' })
  }
  return result
}

/** 批量查询文件句柄占用；Windows 以外或任何查询失败都返回 unknown。 */
export async function queryRestartManagerFiles(paths: readonly string[], options: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<Map<string, RestartManagerResult>> {
  const unique = [...new Map(paths.map((value) => [normalizePath(value), String(value)])).values()].filter(Boolean)
  const all = new Map<string, RestartManagerResult>()
  if (process.platform !== 'win32') {
    for (const path of unique) all.set(normalizePath(path), { path, state: 'unknown', processes: [], error: 'Restart Manager 仅支持 Windows' })
    return all
  }
  if (!unique.length) return all
  // 路径放临时文件，PowerShell 命令本身保持固定长度；一次 Add-Type 查询所有文件。
  const pathsFile = nodePath.join(os.tmpdir(), `cordclean-rm-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.json`)
  try {
    await fs.writeFile(pathsFile, JSON.stringify(unique), 'utf8')
    const script = SCRIPT.replace('__PATHS_FILE__', pathsFile.replace(/'/g, "''"))
    let response = await powershell(script, {
      timeout: options.timeoutMs ?? 120_000,
      maxBuffer: 16 * 1024 * 1024,
      signal: options.signal,
    })
    // PowerShell/AMSI 在系统高负载下偶发启动失败；只读查询可以安全重试一次，
    // 不能让一次瞬时失败把整批文件都标成 unknown 而阻断清理。
    if (!response.ok && !options.signal?.aborted) {
      response = await powershell(script, {
        timeout: options.timeoutMs ?? 120_000,
        maxBuffer: 16 * 1024 * 1024,
        signal: options.signal,
      })
    }
    if (options.signal?.aborted) {
      for (const path of unique) all.set(normalizePath(path), { path, state: 'unknown', processes: [], error: 'Restart Manager 查询已取消' })
    } else if (!response.ok) {
      for (const path of unique) all.set(normalizePath(path), { path, state: 'unknown', processes: [], error: response.stderr || 'PowerShell 调用失败' })
    } else {
      const parsed = parseRestartManagerResults(response.stdout, unique)
      for (const [key, value] of parsed) all.set(key, value)
    }
  } catch (error) {
    for (const path of unique) {
      all.set(normalizePath(path), { path, state: 'unknown', processes: [], error: error instanceof Error ? error.message : String(error) })
    }
  } finally {
    await fs.rm(pathsFile, { force: true }).catch(() => {})
  }
  return all
}
