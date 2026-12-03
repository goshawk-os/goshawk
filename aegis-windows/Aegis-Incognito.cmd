@echo off
title Aegis Incognito
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0aegis-core.ps1" -Private %*
if errorlevel 1 (
    echo.
    echo Aegis Incognito could not launch. See the message above.
    pause
)
