# CordClean OS 级隔离可行性 spike 的 PowerShell 编排器（仅用于 spike）。
# 负责：准备目录与 ACL/Low 标签 → 编译 SandboxLauncher.cs → 以受限令牌+Low IL+Job Object 启动探针 → 汇总 JSON。
param(
  [Parameter(Mandatory = $true)][string]$Root,
  [Parameter(Mandatory = $true)][string]$NodeExe,
  [Parameter(Mandatory = $true)][string]$ProbeScript,
  [Parameter(Mandatory = $true)][string]$CapabilitySid,
  [Parameter(Mandatory = $true)][int]$NetworkPort
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
$stage = 'init'
try {
  $launcher = Join-Path $PSScriptRoot 'SandboxLauncher.cs'
  if (-not (Test-Path -LiteralPath $launcher)) { throw "SandboxLauncher.cs not found: $launcher" }
  Add-Type -Path $launcher

  $allowed = Join-Path $Root 'allowed'
  $outside = Join-Path $Root 'outside'
  $lowOnly = Join-Path $Root 'lowonly'
  New-Item -ItemType Directory -Path $allowed -Force | Out-Null
  New-Item -ItemType Directory -Path $outside -Force | Out-Null
  New-Item -ItemType Directory -Path $lowOnly -Force | Out-Null
  $sentinel = Join-Path $outside 'sentinel.txt'
  Set-Content -LiteralPath $sentinel -Value 'sentinel-outside' -Encoding UTF8 | Out-Null

  # 1) 仅 allowed 目录授予能力 SID Modify（可继承）；Low 标签让 Low 完整性令牌可以写它。
  $stage = 'acl-grant'
  $sid = New-Object System.Security.Principal.SecurityIdentifier($CapabilitySid)
  $acl = Get-Acl -LiteralPath $allowed
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($sid, 'Modify', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
  $acl.AddAccessRule($rule)
  Set-Acl -LiteralPath $allowed -AclObject $acl

  # 2) allowed 与 lowonly 都设置 Low 完整性标签（lowonly 故意不授予能力 SID，用于验证 ACL 能力是写边界的一部分）。
  $stage = 'low-label-allowed'
  & icacls.exe $allowed /setintegritylevel '(OI)(CI)L' | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "icacls setintegritylevel allowed failed: $LASTEXITCODE" }
  $stage = 'low-label-lowonly'
  & icacls.exe $lowOnly /setintegritylevel '(OI)(CI)L' | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "icacls setintegritylevel lowonly failed: $LASTEXITCODE" }

  # 3) 让子进程的 TEMP/TMP 指向可写目录（避免 Node 因系统 TEMP 为 Medium 而失败）。
  $env:TEMP = $allowed
  $env:TMP = $allowed

  # DSH 经验：logon SID + Everyone 是 keep-alive 组；缺少 logon SID 时受限令牌下
  # 子进程可能在 DLL 初始化阶段以 0xC0000142 失败。
  # 从 TokenGroups 中找 SE_GROUP_LOGON_ID（属性高位 0xC0000000）对应的 logon SID；
  # whoami/.NET Groups 可能不展示它（本机实测只出现在 TokenGroups）。
  $tokenGroups = ([CordCleanSandboxLauncher]::DumpTokenGroups()).Split(',')
  $logonEntry = $tokenGroups | Where-Object { $_ -match '^S-1-5-5-\d+-\d+:C000000' } | Select-Object -First 1
  $logonSid = if ($logonEntry) { $logonEntry.Split(':')[0] } else { $null }
  $logonSidSource = 'token'
  if (-not $logonSid) { $logonSid = 'S-1-2-1'; $logonSidSource = 'console-fallback' }
  $restrict = 'S-1-1-0,' + $logonSid + ',' + $CapabilitySid
  $node = '"' + $NodeExe + '"'
  $probe = '"' + $ProbeScript + '"'

  # 4) 边界探针：受限令牌 + Low IL + Job Object（192 MB 进程内存上限）。
  $stage = 'boundary-run'
  $boundaryCmd = $node + ' ' + $probe + ' boundary "' + $allowed + '" "' + $outside + '" "' + $lowOnly + '" ' + $NetworkPort
  $boundaryRun = [CordCleanSandboxLauncher]::Run($boundaryCmd, $allowed, $restrict, $true, 192, 0)
  $boundaryResultPath = Join-Path $allowed 'probe-result.json'
  if (-not (Test-Path -LiteralPath $boundaryResultPath)) {
    throw "boundary probe produced no result file (run=$boundaryRun)"
  }
  $boundary = Get-Content -LiteralPath $boundaryResultPath -Raw -Encoding UTF8 | ConvertFrom-Json

  # 5) Job Object kill-on-close 探针：子进程 1.5s 后写 marker；父进程在 400ms 关闭 Job 句柄。
  $stage = 'kill-run'
  $killMarker = Join-Path $allowed 'kill-marker.txt'
  if (Test-Path -LiteralPath $killMarker) { Remove-Item -LiteralPath $killMarker -Force }
  $killCmd = $node + ' ' + $probe + ' kill "' + $allowed + '" "' + $outside + '" "' + $lowOnly + '" 0'
  $killRun = [CordCleanSandboxLauncher]::Run($killCmd, $allowed, $restrict, $true, 192, 400)
  $killParts = $killRun.Split('|')
  $killResult = [ordered]@{
    pid = [int]$killParts[0]
    exitCode = [int]$killParts[1]
    markerAbsent = (-not (Test-Path -LiteralPath $killMarker))
    closeJobAfterMs = 400
  }

  $output = [ordered]@{
    ok = $true
    capabilitySid = $CapabilitySid
    keepAliveSid = $logonSid
    keepAliveSidSource = $logonSidSource
    root = $Root
    allowed = $allowed
    outside = $outside
    lowOnly = $lowOnly
    boundaryRun = $boundaryRun
    boundary = $boundary
    sentinelStillExists = (Test-Path -LiteralPath $sentinel)
    blockedFileExists = (Test-Path -LiteralPath (Join-Path $outside 'blocked.txt'))
    lowOnlyFileExists = (Test-Path -LiteralPath (Join-Path $lowOnly 'lowonly.txt'))
    kill = $killResult
    powershell = $PSVersionTable.PSVersion.ToString()
  }
  $output | ConvertTo-Json -Depth 10 -Compress
}
catch {
  $err = [ordered]@{
    ok = $false
    stage = $stage
    error = $_.Exception.Message
  }
  $err | ConvertTo-Json -Depth 5 -Compress
}
