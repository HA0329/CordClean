#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <node_api.h>
#include <stdint.h>
#include <cmath>
#include <string>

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

// Open the reparse point itself, deny new writers/deleters, verify the signed
// size + last-write timestamp, then mark THIS HANDLE for deletion. Never recurse.
static napi_value DeleteFileIfMatches(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3];
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
  if (argc != 3) return Result(env, "invalid-arguments", ERROR_INVALID_PARAMETER);

  std::wstring path;
  double expectedSize = 0, expectedMtimeMs = 0;
  if (!ReadString(env, argv[0], path) || !Number(env, argv[1], expectedSize) || !Number(env, argv[2], expectedMtimeMs)
      || expectedSize < 0 || expectedMtimeMs <= 0) {
    return Result(env, "invalid-arguments", ERROR_INVALID_PARAMETER);
  }

  HANDLE handle = CreateFileW(path.c_str(), DELETE | FILE_READ_ATTRIBUTES,
      FILE_SHARE_READ, nullptr, OPEN_EXISTING,
      FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_SEQUENTIAL_SCAN, nullptr);
  if (handle == INVALID_HANDLE_VALUE) return Result(env, "open-failed", GetLastError());

  BY_HANDLE_FILE_INFORMATION fileInfo{};
  if (!GetFileInformationByHandle(handle, &fileInfo)) {
    DWORD error = GetLastError(); CloseHandle(handle); return Result(env, "stat-failed", error);
  }
  if ((fileInfo.dwFileAttributes & FILE_ATTRIBUTE_REPARSE_POINT) != 0
      || (fileInfo.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) != 0) {
    CloseHandle(handle); return Result(env, "unsupported-kind", ERROR_REPARSE_TAG_INVALID);
  }

  ULARGE_INTEGER size;
  size.HighPart = fileInfo.nFileSizeHigh; size.LowPart = fileInfo.nFileSizeLow;
  ULARGE_INTEGER writeTime;
  writeTime.HighPart = fileInfo.ftLastWriteTime.dwHighDateTime;
  writeTime.LowPart = fileInfo.ftLastWriteTime.dwLowDateTime;
  const double actualMtimeMs = static_cast<double>(writeTime.QuadPart) / 10000.0 - 11644473600000.0;
  if (static_cast<double>(size.QuadPart) != expectedSize || fabs(actualMtimeMs - expectedMtimeMs) > 2.0) {
    CloseHandle(handle); return Result(env, "changed", ERROR_FILE_INVALID);
  }

  FILE_DISPOSITION_INFO disposition{};
  disposition.DeleteFile = TRUE;
  if (!SetFileInformationByHandle(handle, FileDispositionInfo, &disposition, sizeof(disposition))) {
    DWORD error = GetLastError(); CloseHandle(handle); return Result(env, "delete-failed", error);
  }
  CloseHandle(handle);
  return Result(env, "deleted", ERROR_SUCCESS);
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_value fn;
  napi_create_function(env, "deleteFileIfMatches", NAPI_AUTO_LENGTH, DeleteFileIfMatches, nullptr, &fn);
  napi_set_named_property(env, exports, "deleteFileIfMatches", fn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
