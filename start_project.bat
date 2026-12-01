@echo off
echo ===================================================
echo   VayuNetra — Full-Stack Startup Launcher
echo ===================================================

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python 3.11+ is required but not found in PATH.
    pause
    exit /b 1
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js and npm.cmd are required but not found in PATH.
    pause
    exit /b 1
)

echo Launching Backend API in a new terminal...
start "VayuNetra Backend" cmd /k "%~dp0start_backend.bat"

echo Launching Frontend UI in a new terminal...
start "VayuNetra Frontend" cmd /k "%~dp0start_frontend.bat"

echo.
echo VayuNetra services launched:
echo   Backend API : http://127.0.0.1:8000
echo   Swagger Docs: http://127.0.0.1:8000/docs
echo   Frontend UI : http://127.0.0.1:5173
echo.
pause
