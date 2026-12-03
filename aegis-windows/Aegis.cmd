@echo off
title Aegis Browser
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0aegis-core.ps1" %*
if errorlevel 1 (
    echo.
    echo Aegis could not launch. See the message above.
    pause
)
