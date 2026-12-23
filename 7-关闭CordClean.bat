@echo off
chcp 65001 >nul
cd /d "%~dp0"
node "%~dp0scripts\stop.mjs"
set "CC_EXIT=%ERRORLEVEL%"
pause
exit /b %CC_EXIT%
