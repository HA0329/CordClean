{
  "targets": [
    {
      "target_name": "cordclean_windows_fs",
      "sources": [ "windows_fs.cc" ],
      "defines": [ "NAPI_VERSION=8", "UNICODE", "_UNICODE", "WIN32_LEAN_AND_MEAN", "NOMINMAX" ],
      "conditions": [ [ "OS=='win'", { "libraries": [ "Kernel32.lib" ] } ] ]
    }
  ]
}
