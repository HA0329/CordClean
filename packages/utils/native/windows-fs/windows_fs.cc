#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <node_api.h>
#include <stdint.h>
#include <cmath>
#include <string>
#include <vector>
#include <algorithm>
#include <cerrno>

static napi_value Result(napi_env env, const char* status, DWORD error = 0) {
  napi_value obj, value, code;
  napi_create_object(env, &obj);
  napi_create_string_utf8(env, status, NAPI_AUTO_LENGTH, &value);
  napi_set_named_property(env, obj, "status", value);
  napi_create_uint32(env, error, &code);
  napi_set_named_property(env, obj, "win32Error", code);
  return obj;
}

static bool ReadString(napi_env env, napi_value value, std::wstring& out) {
  size_t length = 0;
  if (napi_get_value_string_utf16(env, value, nullptr, 0, &length) != napi_ok || length == 0 || length > 32760) return false;
  out.resize(length + 1);
  size_t copied = 0;
  if (napi_get_value_string_utf16(env, value, reinterpret_cast<char16_t*>(&out[0]), length + 1, &copied) != napi_ok) return false;
  out.resize(copied);
  return true;
}

static bool Number(napi_env env, napi_value value, double& out) {
  return napi_get_value_double(env, value, &out) == napi_ok;
}

static bool ParseUnsigned(const std::wstring& value, unsigned __int64& out) {
  if (value.empty()) return false;
  wchar_t* end = nullptr;
  errno = 0;
  unsigned __int64 parsed = _wcstoui64(value.c_str(), &end, 10);
  if (errno != 0 || end == value.c_str() || *end != L'\0') return false;
  out = parsed;
  return true;
}

static bool IsDriveAbsolutePath(const std::wstring& path) {
  size_t offset = path.rfind(L"\\\\?\\", 0) == 0 ? 4 : 0;
  return path.size() >= offset + 3 &&
    ((path[offset] >= L'A' && path[offset] <= L'Z') || (path[offset] >= L'a' && path[offset] <= L'z')) &&
    path[offset + 1] == L':' && (path[offset + 2] == L'\\' || path[offset + 2] == L'/');
}

static std::wstring ParentPath(const std::wstring& value) {
  std::wstring path = value;
  while (path.size() > 3 && (path.back() == L'\\' || path.back() == L'/')) path.pop_back();
  size_t rootLength = path.rfind(L"\\\\?\\", 0) == 0 ? 7 : 3;
  size_t slash = path.find_last_of(L"\\/");
  if (slash == std::wstring::npos || slash < rootLength - 1) return L"";
  if (slash + 1 == rootLength) return path.substr(0, rootLength);
  return path.substr(0, slash);
}

static bool SameIdentity(HANDLE handle, DWORD expectedVolume, unsigned __int64 expectedFileId) {
  BY_HANDLE_FILE_INFORMATION info{};
  if (!GetFileInformationByHandle(handle, &info)) return false;
  ULARGE_INTEGER id{};
  id.HighPart = info.nFileIndexHigh;
  id.LowPart = info.nFileIndexLow;
  return info.dwVolumeSerialNumber == expectedVolume && id.QuadPart == expectedFileId;
}

// Open every ancestor from the volume root toward the target's parent. Keep
// handles alive through deletion; no reparse-point ancestor is accepted.
static bool LockParentChain(const std::wstring& target, std::vector<HANDLE>& handles, DWORD& error) {
  if (!IsDriveAbsolutePath(target)) { error = ERROR_NOT_SUPPORTED; return false; }
  std::vector<std::wstring> parents;
  std::wstring current = ParentPath(target);
  if (current.empty()) { error = ERROR_BAD_PATHNAME; return false; }
  while (!current.empty()) {
    parents.push_back(current);
    size_t rootLength = current.rfind(L"\\\\?\\", 0) == 0 ? 7 : 3;
    if (current.size() <= rootLength) break;
    current = ParentPath(current);
  }
  std::reverse(parents.begin(), parents.end());
  for (const auto& parent : parents) {
    HANDLE handle = CreateFileW(parent.c_str(), FILE_READ_ATTRIBUTES,
      FILE_SHARE_READ, nullptr, OPEN_EXISTING,
      FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
    if (handle == INVALID_HANDLE_VALUE) { error = GetLastError(); return false; }
    BY_HANDLE_FILE_INFORMATION info{};
    if (!GetFileInformationByHandle(handle, &info)) {
      error = GetLastError(); CloseHandle(handle); return false;
    }
    if ((info.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) == 0 ||
        (info.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0) {
      error = ERROR_CANT_ACCESS_FILE; CloseHandle(handle); return false;
    }
    handles.push_back(handle);
  }
  return true;
}

static void CloseAll(std::vector<HANDLE>& handles) {
  for (HANDLE handle : handles) if (handle != INVALID_HANDLE_VALUE) CloseHandle(handle);
  handles.clear();
}

// Delete by the verified file handle, not by re-resolving the path for unlink.
// Exact volume serial + 64-bit file index are mandatory; parent directory
// handles are retained and deny new delete/write opens during the operation.
static napi_value DeleteFileIfMatches(napi_env env, napi_callback_info info) {
  size_t argc = 5;
  napi_value argv[5];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  if (argc != 5) return Result(env, "invalid-arguments", ERROR_INVALID_PARAMETER);

  std::wstring path, volumeText, fileIdText;
  double expectedSize = 0, expectedMtimeMs = 0;
  if (!ReadString(env, argv[0], path) || !Number(env, argv[1], expectedSize) ||
      !Number(env, argv[2], expectedMtimeMs) || !ReadString(env, argv[3], volumeText) ||
      !ReadString(env, argv[4], fileIdText) || expectedSize < 0 || expectedMtimeMs <= 0) {
    return Result(env, "invalid-arguments", ERROR_INVALID_PARAMETER);
  }
  unsigned __int64 volumeValue = 0, fileId = 0;
  if (!ParseUnsigned(volumeText, volumeValue) || volumeValue > 0xffffffffULL || !ParseUnsigned(fileIdText, fileId))
    return Result(env, "invalid-arguments", ERROR_INVALID_PARAMETER);

  std::vector<HANDLE> parentHandles;
  DWORD parentError = ERROR_SUCCESS;
  if (!LockParentChain(path, parentHandles, parentError)) {
    CloseAll(parentHandles);
    return Result(env, "parent-chain-unsafe", parentError);
  }

  HANDLE handle = CreateFileW(path.c_str(), DELETE | FILE_READ_ATTRIBUTES,
      FILE_SHARE_READ, nullptr, OPEN_EXISTING,
      FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_SEQUENTIAL_SCAN, nullptr);
  if (handle == INVALID_HANDLE_VALUE) {
    DWORD error = GetLastError(); CloseAll(parentHandles); return Result(env, "open-failed", error);
  }

  BY_HANDLE_FILE_INFORMATION fileInfo{};
  if (!GetFileInformationByHandle(handle, &fileInfo)) {
    DWORD error = GetLastError(); CloseHandle(handle); CloseAll(parentHandles); return Result(env, "stat-failed", error);
  }
  if ((fileInfo.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0 ||
      (fileInfo.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) != 0) {
    CloseHandle(handle); CloseAll(parentHandles); return Result(env, "unsupported-kind", ERROR_CANT_ACCESS_FILE);
  }
  if (!SameIdentity(handle, static_cast<DWORD>(volumeValue), fileId)) {
    CloseHandle(handle); CloseAll(parentHandles); return Result(env, "changed", ERROR_FILE_INVALID);
  }
  // A file with multiple hard links has more than one directory entry pointing
  // to the same file object. Refuse destructive handling until the user has
  // explicitly reviewed that shared identity.
  if (fileInfo.nNumberOfLinks != 1) {
    CloseHandle(handle); CloseAll(parentHandles); return Result(env, "hardlink-refused", ERROR_TOO_MANY_LINKS);
  }

  ULARGE_INTEGER size{};
  size.HighPart = fileInfo.nFileSizeHigh; size.LowPart = fileInfo.nFileSizeLow;
  ULARGE_INTEGER writeTime{};
  writeTime.HighPart = fileInfo.ftLastWriteTime.dwHighDateTime;
  writeTime.LowPart = fileInfo.ftLastWriteTime.dwLowDateTime;
  const double actualMtimeMs = static_cast<double>(writeTime.QuadPart) / 10000.0 - 11644473600000.0;
  if (static_cast<double>(size.QuadPart) != expectedSize || fabs(actualMtimeMs - expectedMtimeMs) > 2.0) {
    CloseHandle(handle); CloseAll(parentHandles); return Result(env, "changed", ERROR_FILE_INVALID);
  }

  // Re-open and compare the complete parent chain while the first set of
  // ancestor handles is still held. Any path substitution is a hard failure.
  std::vector<HANDLE> confirmHandles;
  if (!LockParentChain(path, confirmHandles, parentError) || confirmHandles.size() != parentHandles.size()) {
    CloseHandle(handle); CloseAll(confirmHandles); CloseAll(parentHandles);
    return Result(env, "parent-chain-unsafe", parentError == ERROR_SUCCESS ? ERROR_FILE_INVALID : parentError);
  }
  for (size_t i = 0; i < parentHandles.size(); ++i) {
    BY_HANDLE_FILE_INFORMATION a{}, b{};
    if (!GetFileInformationByHandle(parentHandles[i], &a) || !GetFileInformationByHandle(confirmHandles[i], &b) ||
        a.dwVolumeSerialNumber != b.dwVolumeSerialNumber || a.nFileIndexHigh != b.nFileIndexHigh || a.nFileIndexLow != b.nFileIndexLow) {
      CloseHandle(handle); CloseAll(confirmHandles); CloseAll(parentHandles);
      return Result(env, "parent-chain-unsafe", ERROR_FILE_INVALID);
    }
  }
  CloseAll(confirmHandles);

  FILE_DISPOSITION_INFO disposition{};
  disposition.DeleteFile = TRUE;
  if (!SetFileInformationByHandle(handle, FileDispositionInfo, &disposition, sizeof(disposition))) {
    DWORD error = GetLastError(); CloseHandle(handle); CloseAll(parentHandles); return Result(env, "delete-failed", error);
  }
  CloseHandle(handle);
  CloseAll(parentHandles);
  return Result(env, "deleted", ERROR_SUCCESS);
}

static napi_value GetCapabilities(napi_env env, napi_callback_info) {
  napi_value obj, value;
  napi_create_object(env, &obj);
  napi_create_uint32(env, 1, &value);
  napi_set_named_property(env, obj, "apiVersion", value);
  napi_create_string_utf8(env, "windows", NAPI_AUTO_LENGTH, &value);
  napi_set_named_property(env, obj, "platform", value);
  napi_create_string_utf8(env, "handle-verified-file-delete", NAPI_AUTO_LENGTH, &value);
  napi_set_named_property(env, obj, "operation", value);
  napi_get_boolean(env, true, &value);
  napi_set_named_property(env, obj, "fileIdCheck", value);
  napi_set_named_property(env, obj, "parentChainCheck", value);
  napi_set_named_property(env, obj, "hardlinkPolicy", value);
  napi_get_boolean(env, false, &value);
  napi_set_named_property(env, obj, "directoryDelete", value);
  napi_set_named_property(env, obj, "uncPaths", value);
  return obj;
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_value fn;
  napi_create_function(env, "deleteFileIfMatches", NAPI_AUTO_LENGTH, DeleteFileIfMatches, nullptr, &fn);
  napi_set_named_property(env, exports, "deleteFileIfMatches", fn);
  napi_create_function(env, "getCapabilities", NAPI_AUTO_LENGTH, GetCapabilities, nullptr, &fn);
  napi_set_named_property(env, exports, "getCapabilities", fn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
