@echo off
chcp 65001 >nul
cd /d "%~dp0"
node "%~dp0scripts\launch.mjs" desktop
set "CC_EXIT=%ERRORLEVEL%"
if not "%CC_EXIT%"=="0" pause
exit /b %CC_EXIT%
