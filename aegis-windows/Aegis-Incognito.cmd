@echo off
setlocal
if exist "%~dp0Aegis.exe" (
  start "" "%~dp0Aegis.exe" --incognito %*
  exit /b 0
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0aegis-launch.ps1" --incognito %*
if errorlevel 1 (
  echo.
  echo Aegis Incognito could not start. See the message above.
  pause
)
