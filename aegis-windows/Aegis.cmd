@echo off
setlocal
if exist "%~dp0Aegis.exe" (
  start "" "%~dp0Aegis.exe" %*
  exit /b 0
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0aegis-launch.ps1" %*
if errorlevel 1 (
  echo.
  echo Aegis Browser could not start. See the message above.
  pause
)
