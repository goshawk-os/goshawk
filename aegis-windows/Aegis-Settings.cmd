@echo off
title Aegis Settings
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0aegis-settings.ps1"
if errorlevel 1 (
    echo.
    echo Aegis Settings could not open. See the message above.
    pause
)
