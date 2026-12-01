@echo off
echo ===================================================
echo   Starting VayuNetra Frontend (React + Vite)
echo ===================================================
cd /d "%~dp0frontend"

where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm.cmd was not found in PATH.
    pause
    exit /b 1
)

if not exist ".env" (
    copy .env.example .env >nul
    echo Created frontend\.env from .env.example
)

if not exist "node_modules" (
    echo Installing frontend npm dependencies...
    call npm.cmd install
)

echo Starting Vite Dev Server at http://127.0.0.1:5173
call npm.cmd run dev -- --host 127.0.0.1 --port 5173
