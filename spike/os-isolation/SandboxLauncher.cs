// CordClean OS 级隔离可行性 spike 的 Win32 启动器（仅用于 spike，不属于生产运行时）。
// 参考 DeepSeek Harness dsh-sandbox-windows-acl 的受限令牌思路：
//   WRITE_RESTRICTED 受限令牌（restricting SIDs = Everyone + 能力 SID）+ Low 完整性 + Job Object。
// 编译方式：PowerShell Add-Type -Path SandboxLauncher.cs（无需额外 npm 依赖）。
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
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
    private const uint CREATE_NO_WINDOW = 0x08000000;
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
}
