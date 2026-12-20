// CordClean OS 级隔离生产启动器（v0.29.0；由 scripts/build-os-sandbox.mjs 编译为 exe）。
// 参照 DeepSeek Harness 的 dsh-sandbox-windows-acl / dsh-win32-process 成熟实现：
//   WRITE_RESTRICTED 受限令牌（restricting SIDs = Everyone + logon SID + 能力 SID）+ Low 完整性 + Job Object；
//   每次授权同时加能力 SID Modify ACE、对 world SID 拒绝 FILE_DELETE_CHILD（ContainerInherit），
//   让能力 ACE 的 DELETE 位成为 work 目录内删除授权的唯一来源；
//   子进程先 CREATE_SUSPENDED 创建，挂入 Job 后才 ResumeThread，避免“挂 Job 前已开始执行”的竞态。
// 两种模式：
//   --acl-grant <dir> <sid> / --acl-revoke <dir> <sid>：为每插件沙箱工作目录授予/撤销能力 SID 写权限；
//   守护运行：以受限令牌启动 Node 子进程，继承 stdio 作为 JSON-lines IPC，等待子进程退出；父进程死亡时终止 Job。
// 注意：与 DSH Windows ACL 沙箱一致，这是写/删边界 + Job 资源/回收；读、网络、Node 子进程等残余边界
// 见 docs/os-isolation-runtime.md。DSH 的 AppContainer 研究表明读/网络隔离与 Node 子进程 stdio 管道存在
// 平台兼容性边界，因此 CordClean 不把受限令牌方案宣称为“完整 OS 沙箱”。
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Threading;

public static class CordCleanSandboxLauncher
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct STARTUPINFO
    {
        public int cb;
        public IntPtr lpReserved;
        public IntPtr lpDesktop;
        public IntPtr lpTitle;
        public int dwX;
        public int dwY;
        public int dwXSize;
        public int dwYSize;
        public int dwXCountChars;
        public int dwYCountChars;
        public int dwFillAttribute;
        public int dwFlags;
        public short wShowWindow;
        public short cbReserved2;
        public IntPtr lpReserved2;
        public IntPtr hStdInput;
        public IntPtr hStdOutput;
        public IntPtr hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct PROCESS_INFORMATION
    {
        public IntPtr hProcess;
        public IntPtr hThread;
        public int dwProcessId;
        public int dwThreadId;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct JOBOBJECT_BASIC_LIMIT_INFORMATION
    {
        public long PerProcessUserTimeLimit;
        public long PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize;
        public UIntPtr MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass;
        public uint SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct IO_COUNTERS
    {
        public ulong ReadOperationCount;
        public ulong WriteOperationCount;
        public ulong OtherOperationCount;
        public ulong ReadTransferCount;
        public ulong WriteTransferCount;
        public ulong OtherTransferCount;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
    {
        public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
        public IO_COUNTERS IoInfo;
        public UIntPtr ProcessMemoryLimit;
        public UIntPtr JobMemoryLimit;
        public UIntPtr PeakProcessMemoryUsed;
        public UIntPtr PeakJobMemoryUsed;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct TRUSTEE_W
    {
        public IntPtr pMultipleTrustee;
        public int MultipleTrusteeOperation;
        public int TrusteeForm;
        public int TrusteeType;
        public IntPtr ptstrName;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct EXPLICIT_ACCESS_W
    {
        public uint grfAccessPermissions;
        public uint grfAccessMode;
        public uint grfInheritance;
        public TRUSTEE_W Trustee;
    }

    [DllImport("kernel32.dll")]
    private static extern IntPtr GetCurrentProcess();

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern uint WaitForSingleObject(IntPtr hHandle, uint dwMilliseconds);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern uint ResumeThread(IntPtr hThread);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetExitCodeProcess(IntPtr hProcess, out uint lpExitCode);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern IntPtr CreateJobObjectW(IntPtr lpJobAttributes, string lpName);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetInformationJobObject(IntPtr hJob, int JobObjectInfoClass, IntPtr lpJobObjectInfo, uint cbJobObjectInfoLength);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool AssignProcessToJobObject(IntPtr hJob, IntPtr hProcess);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool TerminateJobObject(IntPtr hJob, uint uExitCode);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool OpenProcessToken(IntPtr ProcessHandle, uint DesiredAccess, out IntPtr TokenHandle);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool CreateRestrictedToken(
        IntPtr ExistingTokenHandle,
        uint Flags,
        uint DisableSidCount,
        IntPtr SidsToDisable,
        uint DeletePrivilegeCount,
        IntPtr PrivilegesToDelete,
        uint RestrictedSidCount,
        IntPtr SidsToRestrict,
        out IntPtr NewTokenHandle);

    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool ConvertStringSidToSidW(string StringSid, out IntPtr Sid);

    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool ConvertSidToStringSidW(IntPtr Sid, out IntPtr StringSid);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern int GetLengthSid(IntPtr Sid);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool SetTokenInformation(IntPtr TokenHandle, int TokenInformationClass, IntPtr TokenInformation, int TokenInformationLength);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern bool GetTokenInformation(IntPtr TokenHandle, int TokenInformationClass, IntPtr TokenInformation, int TokenInformationLength, out int ReturnLength);

    [DllImport("advapi32.dll", SetLastError = true)]
    private static extern uint SetEntriesInAclW(uint cCount, ref EXPLICIT_ACCESS_W pExplicitAccess, IntPtr OldAcl, out IntPtr NewAcl);

    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CreateProcessAsUserW(
        IntPtr hToken,
        string lpApplicationName,
        StringBuilder lpCommandLine,
        IntPtr lpProcessAttributes,
        IntPtr lpThreadAttributes,
        bool bInheritHandles,
        uint dwCreationFlags,
        IntPtr lpEnvironment,
        string lpCurrentDirectory,
        ref STARTUPINFO lpStartupInfo,
        out PROCESS_INFORMATION lpProcessInformation);

    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CreateProcessWithTokenW(
        IntPtr hToken,
        uint dwLogonFlags,
        string lpApplicationName,
        StringBuilder lpCommandLine,
        uint dwCreationFlags,
        IntPtr lpEnvironment,
        string lpCurrentDirectory,
        ref STARTUPINFO lpStartupInfo,
        out PROCESS_INFORMATION lpProcessInformation);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr LocalFree(IntPtr hMem);

    private const uint TOKEN_ASSIGN_PRIMARY = 0x0001;
    private const uint TOKEN_DUPLICATE = 0x0002;
    private const uint TOKEN_QUERY = 0x0008;
    private const uint TOKEN_ADJUST_DEFAULT = 0x0080;
    private const uint TOKEN_ACCESS = TOKEN_ASSIGN_PRIMARY | TOKEN_DUPLICATE | TOKEN_QUERY | TOKEN_ADJUST_DEFAULT;
    private const uint DISABLE_MAX_PRIVILEGE = 0x0001;
    private const uint WRITE_RESTRICTED = 0x0008;
    private const int TOKEN_INTEGRITY_LEVEL = 25;
    private const int TOKEN_DEFAULT_DACL = 6;
    private const uint FILE_ALL_ACCESS = 0x001F01FF;
    private const uint GRANT_ACCESS = 1;
    private const uint SE_GROUP_INTEGRITY = 0x00000020;
    private const uint JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x00002000;
    private const uint JOB_OBJECT_LIMIT_PROCESS_MEMORY = 0x00000100;
    private const uint FILE_DELETE_CHILD = 0x00000040;
    private const uint CREATE_NO_WINDOW = 0x08000000;
    private const uint CREATE_SUSPENDED = 0x00000004;
    private const int JobObjectExtendedLimitInformation = 9;
    private const uint WAIT_OBJECT_0 = 0;
    private const uint WAIT_TIMEOUT = 0x00000102;

    private static Exception Win32(string what, int code)
    {
        return new Win32Exception(code, "Win32 " + what + " failed (error " + code + ": " + new Win32Exception(code).Message + ")");
    }

    private static IntPtr GetSidPtr(string sid)
    {
        IntPtr ptr;
        if (!ConvertStringSidToSidW(sid, out ptr) || ptr == IntPtr.Zero)
        {
            throw Win32("ConvertStringSidToSid(" + sid + ")", Marshal.GetLastWin32Error());
        }
        return ptr;
    }

    private static IntPtr CreateLowIntegrityToken(IntPtr baseToken)
    {
        IntPtr lowSid = GetSidPtr("S-1-16-4096");
        int sidLength = GetLengthSid(lowSid);
        if (sidLength <= 0) throw Win32("GetLengthSid(Low)", Marshal.GetLastWin32Error());
        IntPtr info = Marshal.AllocHGlobal(16 + sidLength);
        try
        {
            for (int i = 0; i < 16 + sidLength; i++) Marshal.WriteByte(info, i, 0);
            Marshal.WriteIntPtr(info, 0, lowSid);
            Marshal.WriteInt32(info, 8, unchecked((int)SE_GROUP_INTEGRITY));
            if (!SetTokenInformation(baseToken, TOKEN_INTEGRITY_LEVEL, info, 16 + sidLength))
            {
                throw Win32("SetTokenInformation(TokenIntegrityLevel=Low)", Marshal.GetLastWin32Error());
            }
        }
        finally
        {
            Marshal.FreeHGlobal(info);
            LocalFree(lowSid);
        }
        return baseToken;
    }

    /// <summary>
    /// 把能力 SID 的完全访问 ACE 合并进令牌默认 DACL。受限令牌新建的匿名管道/事件等对象
    /// 默认不带 restricting SID，pass-2 写检查会失败（典型表现：子进程 0xC0000142 / spawn EPERM）。
    /// 参考 DSH token.ts 的 setTokenDefaultDaclGrant。
    /// </summary>
    private static void SetDefaultDaclGrant(IntPtr token, IntPtr sidPtr)
    {
        int needed;
        GetTokenInformation(token, TOKEN_DEFAULT_DACL, IntPtr.Zero, 0, out needed);
        if (needed <= 0) throw Win32("GetTokenInformation(TokenDefaultDacl size)", Marshal.GetLastWin32Error());
        IntPtr buffer = Marshal.AllocHGlobal(needed);
        IntPtr newDacl = IntPtr.Zero;
        try
        {
            if (!GetTokenInformation(token, TOKEN_DEFAULT_DACL, buffer, needed, out needed))
            {
                throw Win32("GetTokenInformation(TokenDefaultDacl)", Marshal.GetLastWin32Error());
            }
            IntPtr currentDacl = Marshal.ReadIntPtr(buffer, 0);
            if (currentDacl == IntPtr.Zero) throw new InvalidOperationException("token carries no default DACL to extend");
            EXPLICIT_ACCESS_W ea = new EXPLICIT_ACCESS_W();
            ea.grfAccessPermissions = FILE_ALL_ACCESS;
            ea.grfAccessMode = GRANT_ACCESS;
            ea.grfInheritance = 0;
            ea.Trustee.pMultipleTrustee = IntPtr.Zero;
            ea.Trustee.MultipleTrusteeOperation = 0;
            ea.Trustee.TrusteeForm = 0; // TRUSTEE_IS_SID
            ea.Trustee.TrusteeType = 0; // TRUSTEE_IS_UNKNOWN
            ea.Trustee.ptstrName = sidPtr;
            uint result = SetEntriesInAclW(1, ref ea, currentDacl, out newDacl);
            if (result != 0) throw new Win32Exception(unchecked((int)result), "SetEntriesInAclW default DACL failed (" + result + ")");
            IntPtr info = Marshal.AllocHGlobal(IntPtr.Size);
            try
            {
                Marshal.WriteIntPtr(info, 0, newDacl);
                if (!SetTokenInformation(token, TOKEN_DEFAULT_DACL, info, IntPtr.Size))
                {
                    throw Win32("SetTokenInformation(TokenDefaultDacl)", Marshal.GetLastWin32Error());
                }
            }
            finally
            {
                Marshal.FreeHGlobal(info);
            }
        }
        finally
        {
            if (newDacl != IntPtr.Zero) LocalFree(newDacl);
            Marshal.FreeHGlobal(buffer);
        }
    }

    private static IntPtr CreateRestrictedToken(IntPtr currentToken, string[] restrictSids, bool lowIntegrity)
    {
        IntPtr[] sidPtrs = new IntPtr[restrictSids.Length];
        IntPtr sidBuffer = IntPtr.Zero;
        try
        {
            for (int i = 0; i < restrictSids.Length; i++) sidPtrs[i] = GetSidPtr(restrictSids[i]);
            sidBuffer = Marshal.AllocHGlobal(16 * sidPtrs.Length);
            for (int i = 0; i < 16 * sidPtrs.Length; i++) Marshal.WriteByte(sidBuffer, i, 0);
            for (int i = 0; i < sidPtrs.Length; i++) Marshal.WriteIntPtr(sidBuffer, 16 * i, sidPtrs[i]);
            IntPtr newToken;
            if (!CreateRestrictedToken(
                currentToken,
                DISABLE_MAX_PRIVILEGE | WRITE_RESTRICTED,
                0,
                IntPtr.Zero,
                0,
                IntPtr.Zero,
                (uint)sidPtrs.Length,
                sidBuffer,
                out newToken))
            {
                throw Win32("CreateRestrictedToken", Marshal.GetLastWin32Error());
            }
            if (lowIntegrity) CreateLowIntegrityToken(newToken);
            // 最后一个 restricting SID 约定为能力 SID（write allowlist 身份）。
            SetDefaultDaclGrant(newToken, sidPtrs[sidPtrs.Length - 1]);
            return newToken;
        }
        finally
        {
            if (sidBuffer != IntPtr.Zero) Marshal.FreeHGlobal(sidBuffer);
            for (int i = 0; i < sidPtrs.Length; i++) if (sidPtrs[i] != IntPtr.Zero) LocalFree(sidPtrs[i]);
        }
    }

    /// <summary>
    /// 在受限令牌 + Low 完整性 + Job Object（KILL_ON_JOB_CLOSE，可选进程内存上限）下运行命令。
    /// 返回 "pid|exitCode"。closeJobAfterMs 大于 0 时，在指定毫秒后关闭 Job 句柄（触发 kill-on-close）。
    /// 任何 Win32 失败都抛出异常（fail-closed，不会回退到不受限 spawn）。
    /// </summary>
    public static string Run(string commandLine, string cwd, string restrictSidsCsv, bool lowIntegrity, int processMemoryMb, int closeJobAfterMs)
    {
        if (string.IsNullOrEmpty(commandLine)) throw new ArgumentException("commandLine is required");
        if (string.IsNullOrEmpty(cwd)) throw new ArgumentException("cwd is required");
        if (string.IsNullOrEmpty(restrictSidsCsv)) throw new ArgumentException("restrictSidsCsv is required");
        string[] restrictSids = restrictSidsCsv.Split(new char[] { ',' }, StringSplitOptions.RemoveEmptyEntries);

        IntPtr currentToken = IntPtr.Zero;
        IntPtr token = IntPtr.Zero;
        IntPtr job = IntPtr.Zero;
        PROCESS_INFORMATION pi = new PROCESS_INFORMATION();
        bool assigned = false;
        try
        {
            IntPtr self = GetCurrentProcess();
            if (!OpenProcessToken(self, TOKEN_ACCESS, out currentToken))
            {
                throw Win32("OpenProcessToken", Marshal.GetLastWin32Error());
            }
            token = CreateRestrictedToken(currentToken, restrictSids, lowIntegrity);

            job = CreateJobObjectW(IntPtr.Zero, null);
            if (job == IntPtr.Zero) throw Win32("CreateJobObjectW", Marshal.GetLastWin32Error());
            JOBOBJECT_EXTENDED_LIMIT_INFORMATION info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if (processMemoryMb > 0)
            {
                info.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PROCESS_MEMORY;
                info.ProcessMemoryLimit = new UIntPtr((ulong)processMemoryMb * 1024UL * 1024UL);
            }
            int infoSize = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
            IntPtr infoPtr = Marshal.AllocHGlobal(infoSize);
            try
            {
                Marshal.StructureToPtr(info, infoPtr, false);
                if (!SetInformationJobObject(job, JobObjectExtendedLimitInformation, infoPtr, (uint)infoSize))
                {
                    throw Win32("SetInformationJobObject", Marshal.GetLastWin32Error());
                }
            }
            finally
            {
                Marshal.FreeHGlobal(infoPtr);
            }

            STARTUPINFO si = new STARTUPINFO();
            si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
            StringBuilder cmd = new StringBuilder(commandLine, commandLine.Length + 256);
            int lastError = 0;
            bool created = CreateProcessAsUserW(
                token,
                null,
                cmd,
                IntPtr.Zero,
                IntPtr.Zero,
                false,
                CREATE_NO_WINDOW,
                IntPtr.Zero,
                cwd,
                ref si,
                out pi);
            if (!created)
            {
                lastError = Marshal.GetLastWin32Error();
                // 标准用户可能没有 SeAssignPrimaryTokenPrivilege；CreateProcessWithTokenW
                // 需要 SeImpersonatePrivilege，作为受限令牌下的第二尝试（仍不会回退到不受限）。
                cmd = new StringBuilder(commandLine, commandLine.Length + 256);
                si = new STARTUPINFO();
                si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
                created = CreateProcessWithTokenW(token, 0, null, cmd, CREATE_NO_WINDOW, IntPtr.Zero, cwd, ref si, out pi);
                if (!created)
                {
                    int second = Marshal.GetLastWin32Error();
                    throw new Win32Exception(lastError, "CreateProcessAsUserW failed (" + lastError + "); CreateProcessWithTokenW failed (" + second + ": " + new Win32Exception(second).Message + ")");
                }
            }
            if (!AssignProcessToJobObject(job, pi.hProcess))
            {
                int code = Marshal.GetLastWin32Error();
                try { TerminateJobObject(job, 1); } catch { }
                try { CloseHandle(pi.hProcess); } catch { }
                try { CloseHandle(pi.hThread); } catch { }
                pi.hProcess = IntPtr.Zero;
                pi.hThread = IntPtr.Zero;
                throw Win32("AssignProcessToJobObject", code);
            }
            assigned = true;
            int pid = pi.dwProcessId;

            if (closeJobAfterMs > 0)
            {
                Thread.Sleep(closeJobAfterMs);
                // 关闭最后一个 Job 句柄 → KILL_ON_JOB_CLOSE 终止 Job 内所有进程（含子孙进程）。
                CloseHandle(job);
                job = IntPtr.Zero;
            }

            uint wait = WaitForSingleObject(pi.hProcess, 20000);
            if (wait == WAIT_TIMEOUT)
            {
                try { TerminateJobObject(job, 1); } catch { }
                try { TerminateProcess(pi.hProcess, 1); } catch { }
                throw new TimeoutException("sandboxed child did not exit within 20000ms");
            }
            uint exitCode;
            if (!GetExitCodeProcess(pi.hProcess, out exitCode)) throw Win32("GetExitCodeProcess", Marshal.GetLastWin32Error());
            return pid.ToString() + "|" + exitCode.ToString();
        }
        finally
        {
            if (!assigned && pi.hProcess != IntPtr.Zero) { try { TerminateJobObject(job, 1); } catch { } try { CloseHandle(pi.hProcess); } catch { } }
            if (pi.hProcess != IntPtr.Zero) { try { CloseHandle(pi.hProcess); } catch { } }
            if (pi.hThread != IntPtr.Zero) { try { CloseHandle(pi.hThread); } catch { } }
            if (job != IntPtr.Zero) { try { CloseHandle(job); } catch { } }
            if (token != IntPtr.Zero) { try { CloseHandle(token); } catch { } }
            if (currentToken != IntPtr.Zero) { try { CloseHandle(currentToken); } catch { } }
        }
    }

    /// <summary>调试/取证：列出当前进程令牌的 SID 与属性（spike 报告用，不参与生产逻辑）。</summary>
    public static string DumpTokenGroups()
    {
        IntPtr currentToken;
        if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, out currentToken)) throw Win32("OpenProcessToken", Marshal.GetLastWin32Error());
        try
        {
            int needed;
            GetTokenInformation(currentToken, 2, IntPtr.Zero, 0, out needed);
            if (needed <= 0) return "";
            IntPtr buffer = Marshal.AllocHGlobal(needed);
            try
            {
                if (!GetTokenInformation(currentToken, 2, buffer, needed, out needed)) throw Win32("GetTokenInformation(TokenGroups)", Marshal.GetLastWin32Error());
                int count = Marshal.ReadInt32(buffer, 0);
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < count; i++)
                {
                    IntPtr sid = Marshal.ReadIntPtr(buffer, 8 + 16 * i);
                    uint attrs = unchecked((uint)Marshal.ReadInt32(buffer, 8 + 16 * i + 8));
                    IntPtr strPtr;
                    if (ConvertSidToStringSidW(sid, out strPtr))
                    {
                        string value = Marshal.PtrToStringUni(strPtr);
                        LocalFree(strPtr);
                        if (sb.Length > 0) sb.Append(",");
                        sb.Append(value).Append(":").Append(attrs.ToString("X8"));
                    }
                }
                return sb.ToString();
            }
            finally { Marshal.FreeHGlobal(buffer); }
        }
        finally { CloseHandle(currentToken); }
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool TerminateProcess(IntPtr hProcess, uint uExitCode);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr GetStdHandle(int nStdHandle);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetHandleInformation(IntPtr hObject, uint dwMask, uint dwFlags);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, int dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern uint WaitForMultipleObjects(uint nCount, IntPtr[] lpHandles, bool bWaitAll, uint dwMilliseconds);

    private const uint HANDLE_FLAG_INHERIT = 0x00000001;
    private const int STD_INPUT_HANDLE = -10;
    private const int STD_OUTPUT_HANDLE = -11;
    private const int STD_ERROR_HANDLE = -12;
    private const int STARTF_USESTDHANDLES = 0x00000100;
    private const uint SYNCHRONIZE = 0x00100000;
    private const uint INFINITE = 0xFFFFFFFF;
    private const uint WAIT_FAILED = 0xFFFFFFFF;

    /// <summary>生产入口：ACL 子命令或守护运行一个受限子进程（stdin/stdout 继承为 IPC）。</summary>
    public static int Main(string[] args)
    {
        try
        {
            if (args.Length == 3 && args[0] == "--acl-grant") { AclGrant(args[1], args[2]); return 0; }
            if (args.Length == 3 && args[0] == "--acl-revoke") { AclRevoke(args[1], args[2]); return 0; }

            string capabilitySid = null;
            string cwd = null;
            int parentPid = 0;
            int memoryMb = 256;
            bool lowIntegrity = true;
            List<string> command = new List<string>();
            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i];
                if (a == "--capability-sid") { capabilitySid = args[++i]; }
                else if (a == "--cwd") { cwd = args[++i]; }
                else if (a == "--parent-pid") { parentPid = int.Parse(args[++i]); }
                else if (a == "--memory-mb") { memoryMb = int.Parse(args[++i]); }
                else if (a == "--no-low-integrity") { lowIntegrity = false; }
                else if (a == "--")
                {
                    i++;
                    while (i < args.Length) command.Add(args[i++]);
                    break;
                }
                else { throw new ArgumentException("unknown argument: " + a); }
            }
            if (String.IsNullOrEmpty(capabilitySid) || String.IsNullOrEmpty(cwd) || command.Count == 0)
                throw new ArgumentException("usage: OsSandboxLauncher.exe --capability-sid <sid> --cwd <dir> [--parent-pid <pid>] [--memory-mb <n>] -- <command> [args...]");
            string restrict = "S-1-1-0," + FindLogonSid() + "," + capabilitySid;
            StringBuilder cl = new StringBuilder();
            for (int i = 0; i < command.Count; i++)
            {
                if (i > 0) cl.Append(' ');
                cl.Append(QuoteArg(command[i]));
            }
            return RunSupervised(cl.ToString(), cwd, restrict, lowIntegrity, memoryMb, parentPid);
        }
        catch (Exception error)
        {
            Console.Error.WriteLine("[os-sandbox-launcher] " + error.Message);
            return 111;
        }
    }

    private static string FindLogonSid()
    {
        try
        {
            string groups = DumpTokenGroups();
            string[] entries = groups.Split(new char[] { ',' }, StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i < entries.Length; i++)
            {
                int colon = entries[i].LastIndexOf(':');
                if (colon <= 0) continue;
                string attrs = entries[i].Substring(colon + 1);
                // SE_GROUP_LOGON_ID = 0xC0000000；TokenGroups attrs 高四位 C000000x
                if (attrs.Length >= 7 && attrs.StartsWith("C000000", StringComparison.OrdinalIgnoreCase))
                    return entries[i].Substring(0, colon);
            }
        }
        catch { /* 回退 console logon SID */ }
        return "S-1-2-1";
    }

    private static string QuoteArg(string arg)
    {
        if (arg == null) return "\"\"";
        if (arg.Length > 0 && arg.IndexOfAny(new char[] { ' ', '\t', '\n', '\v', '"' }) < 0) return arg;
        StringBuilder sb = new StringBuilder();
        sb.Append('"');
        int backslashes = 0;
        for (int i = 0; i < arg.Length; i++)
        {
            char c = arg[i];
            if (c == '\\') { backslashes++; continue; }
            if (c == '"')
            {
                sb.Append('\\', backslashes * 2 + 1);
                sb.Append('"');
                backslashes = 0;
                continue;
            }
            if (backslashes > 0) { sb.Append('\\', backslashes); backslashes = 0; }
            sb.Append(c);
        }
        if (backslashes > 0) sb.Append('\\', backslashes * 2);
        sb.Append('"');
        return sb.ToString();
    }

    private static void AclGrant(string dir, string capabilitySid)
    {
        DirectoryInfo info = new DirectoryInfo(dir);
        if (!info.Exists) throw new DirectoryNotFoundException(dir);
        DirectorySecurity security = info.GetAccessControl();
        SecurityIdentifier sid = new SecurityIdentifier(capabilitySid);
        SecurityIdentifier worldSid = new SecurityIdentifier("S-1-1-0");
        // 幂等：只处理根目录上的显式规则，移除上次残留（能力 SID 的 ACE 与我们的 world DELETE_CHILD 拒绝），
        // 再合并成 DSH 式的一组授权。继承 ACE 由 SetAccessControl 自动传播到现有后代。
        AuthorizationRuleCollection existing = security.GetAccessRules(true, false, typeof(SecurityIdentifier));
        foreach (FileSystemAccessRule oldRule in existing)
        {
            if (oldRule.IdentityReference == null) continue;
            string identity = oldRule.IdentityReference.Value;
            if (String.Equals(identity, capabilitySid, StringComparison.OrdinalIgnoreCase))
            {
                security.RemoveAccessRule(oldRule);
                continue;
            }
            if (String.Equals(identity, worldSid.Value, StringComparison.OrdinalIgnoreCase)
                && oldRule.AccessControlType == AccessControlType.Deny
                && oldRule.FileSystemRights == (FileSystemRights)FILE_DELETE_CHILD)
            {
                security.RemoveAccessRule(oldRule);
            }
        }
        FileSystemAccessRule rule = new FileSystemAccessRule(
            sid, FileSystemRights.Modify,
            InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit,
            PropagationFlags.None, AccessControlType.Allow);
        security.AddAccessRule(rule);
        // DSH：删除类访问可能凭父目录 FILE_DELETE_CHILD 获准而不经过 restricting SID 副署。
        // 向 world 显式拒绝 FILE_DELETE_CHILD，使能力 ACE 的 DELETE 位成为 work 内删除的唯一授权来源。
        // 仅 ContainerInherit：FILE_DELETE_CHILD 只对目录有意义，不能继承到文件（否则会破坏 FullControl 打开）。
        FileSystemAccessRule denyDeleteChild = new FileSystemAccessRule(
            worldSid, (FileSystemRights)FILE_DELETE_CHILD,
            InheritanceFlags.ContainerInherit,
            PropagationFlags.None, AccessControlType.Deny);
        security.AddAccessRule(denyDeleteChild);
        // 一次性 SetAccessControl 同时传播 allow + deny，避免两步之间的策略窗口。
        info.SetAccessControl(security);
    }

    private static void AclRevoke(string dir, string capabilitySid)
    {
        DirectoryInfo info = new DirectoryInfo(dir);
        if (!info.Exists) return;
        DirectorySecurity security = info.GetAccessControl();
        SecurityIdentifier worldSid = new SecurityIdentifier("S-1-1-0");
        AuthorizationRuleCollection rules = security.GetAccessRules(true, false, typeof(SecurityIdentifier));
        foreach (FileSystemAccessRule rule in rules)
        {
            if (rule.IdentityReference == null) continue;
            if (String.Equals(rule.IdentityReference.Value, capabilitySid, StringComparison.OrdinalIgnoreCase))
            {
                security.RemoveAccessRule(rule);
                continue;
            }
            if (String.Equals(rule.IdentityReference.Value, worldSid.Value, StringComparison.OrdinalIgnoreCase)
                && rule.AccessControlType == AccessControlType.Deny
                && rule.FileSystemRights == (FileSystemRights)FILE_DELETE_CHILD)
            {
                // 撤掉本沙箱添加的环境性删除拒绝；文件自身的 DELETE 授权不受影响，用户仍可正常删除 work。
                security.RemoveAccessRule(rule);
            }
        }
        info.SetAccessControl(security);
    }

    /// <summary>
    /// 守护运行受限子进程：继承 stdin/stdout/stderr 作为 IPC；Job KILL_ON_JOB_CLOSE + 进程内存上限；
    /// 同时等待子进程与父进程（宿主）句柄，父进程死亡即终止 Job，避免孤儿。
    /// 返回值：子进程退出码；父进程先退出时返回 137。
    /// </summary>
    private static int RunSupervised(string commandLine, string cwd, string restrictSidsCsv, bool lowIntegrity, int processMemoryMb, int parentPid)
    {
        string[] restrictSids = restrictSidsCsv.Split(new char[] { ',' }, StringSplitOptions.RemoveEmptyEntries);
        IntPtr currentToken = IntPtr.Zero;
        IntPtr token = IntPtr.Zero;
        IntPtr job = IntPtr.Zero;
        IntPtr parentHandle = IntPtr.Zero;
        PROCESS_INFORMATION pi = new PROCESS_INFORMATION();
        bool assigned = false;
        try
        {
            IntPtr hIn = GetStdHandle(STD_INPUT_HANDLE);
            IntPtr hOut = GetStdHandle(STD_OUTPUT_HANDLE);
            IntPtr hErr = GetStdHandle(STD_ERROR_HANDLE);
            if (hIn == IntPtr.Zero || hOut == IntPtr.Zero || hErr == IntPtr.Zero)
                throw new InvalidOperationException("stdio handles are not available for inherited IPC");
            if (!SetHandleInformation(hIn, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT) ||
                !SetHandleInformation(hOut, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT) ||
                !SetHandleInformation(hErr, HANDLE_FLAG_INHERIT, HANDLE_FLAG_INHERIT))
                throw Win32("SetHandleInformation(stdio)", Marshal.GetLastWin32Error());

            if (!OpenProcessToken(GetCurrentProcess(), TOKEN_ACCESS, out currentToken))
                throw Win32("OpenProcessToken", Marshal.GetLastWin32Error());
            token = CreateRestrictedToken(currentToken, restrictSids, lowIntegrity);

            job = CreateJobObjectW(IntPtr.Zero, null);
            if (job == IntPtr.Zero) throw Win32("CreateJobObjectW", Marshal.GetLastWin32Error());
            JOBOBJECT_EXTENDED_LIMIT_INFORMATION info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if (processMemoryMb > 0)
            {
                info.BasicLimitInformation.LimitFlags |= JOB_OBJECT_LIMIT_PROCESS_MEMORY;
                info.ProcessMemoryLimit = new UIntPtr((ulong)processMemoryMb * 1024UL * 1024UL);
            }
            int infoSize = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
            IntPtr infoPtr = Marshal.AllocHGlobal(infoSize);
            try
            {
                Marshal.StructureToPtr(info, infoPtr, false);
                if (!SetInformationJobObject(job, JobObjectExtendedLimitInformation, infoPtr, (uint)infoSize))
                    throw Win32("SetInformationJobObject", Marshal.GetLastWin32Error());
            }
            finally { Marshal.FreeHGlobal(infoPtr); }

            STARTUPINFO si = new STARTUPINFO();
            si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
            si.dwFlags = STARTF_USESTDHANDLES;
            si.hStdInput = hIn;
            si.hStdOutput = hOut;
            si.hStdError = hErr;
            StringBuilder cmd = new StringBuilder(commandLine, commandLine.Length + 256);
            int lastError = 0;
            bool created = CreateProcessAsUserW(
                token, null, cmd, IntPtr.Zero, IntPtr.Zero, true,
                CREATE_NO_WINDOW | CREATE_SUSPENDED, IntPtr.Zero, cwd, ref si, out pi);
            if (!created)
            {
                lastError = Marshal.GetLastWin32Error();
                cmd = new StringBuilder(commandLine, commandLine.Length + 256);
                si = new STARTUPINFO();
                si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
                si.dwFlags = STARTF_USESTDHANDLES;
                si.hStdInput = hIn;
                si.hStdOutput = hOut;
                si.hStdError = hErr;
                created = CreateProcessWithTokenW(token, 0, null, cmd, CREATE_NO_WINDOW | CREATE_SUSPENDED, IntPtr.Zero, cwd, ref si, out pi);
                if (!created)
                {
                    int second = Marshal.GetLastWin32Error();
                    throw new Win32Exception(lastError, "CreateProcessAsUserW failed (" + lastError + "); CreateProcessWithTokenW failed (" + second + ": " + new Win32Exception(second).Message + ")");
                }
            }
            if (!AssignProcessToJobObject(job, pi.hProcess))
            {
                int code = Marshal.GetLastWin32Error();
                try { TerminateJobObject(job, 1); } catch { }
                try { CloseHandle(pi.hProcess); } catch { }
                try { CloseHandle(pi.hThread); } catch { }
                pi.hProcess = IntPtr.Zero;
                pi.hThread = IntPtr.Zero;
                throw Win32("AssignProcessToJobObject", code);
            }
            assigned = true;
            // DSH：子进程以挂起态创建，确认进入 Job 后再恢复执行，关闭“创建后到入 Job 前”的竞态窗口。
            if (ResumeThread(pi.hThread) == 0xFFFFFFFF)
            {
                int resumeCode = Marshal.GetLastWin32Error();
                try { TerminateJobObject(job, 1); } catch { }
                throw Win32("ResumeThread", resumeCode);
            }

            if (parentPid > 0)
            {
                parentHandle = OpenProcess(SYNCHRONIZE, false, parentPid);
                if (parentHandle == IntPtr.Zero) throw Win32("OpenProcess(parent)", Marshal.GetLastWin32Error());
            }
            if (parentHandle != IntPtr.Zero)
            {
                IntPtr[] handles = new IntPtr[] { pi.hProcess, parentHandle };
                uint wait = WaitForMultipleObjects(2, handles, false, INFINITE);
                if (wait == WAIT_OBJECT_0 + 1)
                {
                    // 宿主死亡：终止 Job 中全部后代，避免孤儿
                    try { TerminateJobObject(job, 137); } catch { }
                    WaitForSingleObject(pi.hProcess, 3000);
                    return 137;
                }
                if (wait != WAIT_OBJECT_0)
                    throw Win32("WaitForMultipleObjects", wait == WAIT_FAILED ? Marshal.GetLastWin32Error() : (int)wait);
            }
            else
            {
                uint wait = WaitForSingleObject(pi.hProcess, INFINITE);
                if (wait != WAIT_OBJECT_0) throw Win32("WaitForSingleObject", (int)wait);
            }
            uint exitCode;
            if (!GetExitCodeProcess(pi.hProcess, out exitCode)) throw Win32("GetExitCodeProcess", Marshal.GetLastWin32Error());
            return unchecked((int)exitCode);
        }
        finally
        {
            if (!assigned && pi.hProcess != IntPtr.Zero) { try { TerminateJobObject(job, 1); } catch { } }
            if (pi.hProcess != IntPtr.Zero) { try { CloseHandle(pi.hProcess); } catch { } }
            if (pi.hThread != IntPtr.Zero) { try { CloseHandle(pi.hThread); } catch { } }
            if (parentHandle != IntPtr.Zero) { try { CloseHandle(parentHandle); } catch { } }
            if (job != IntPtr.Zero) { try { CloseHandle(job); } catch { } }
            if (token != IntPtr.Zero) { try { CloseHandle(token); } catch { } }
            if (currentToken != IntPtr.Zero) { try { CloseHandle(currentToken); } catch { } }
        }
    }
}
