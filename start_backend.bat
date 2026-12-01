@echo off
echo ===================================================
echo   Starting VayuNetra Backend (FastAPI + Uvicorn)
echo ===================================================
cd /d "%~dp0backend"

where python >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Python 3.11+ was not found in PATH.
    pause
    exit /b 1
)

if not exist ".env" (
    copy .env.example .env >nul
    echo Created backend\.env from .env.example
)

python -c "import fastapi, uvicorn, xgboost, torch, sklearn" >nul 2>nul
if errorlevel 1 (
    if not exist ".venv\Scripts\python.exe" (
        echo Creating Python virtual environment...
        python -m venv .venv --system-site-packages
    )
    call .venv\Scripts\activate.bat
    echo Installing backend requirements...
    python -m pip install -r requirements.txt
)

if not exist "artifacts\metadata\model_registry.json" (
    echo Trained model artifacts missing. Running training pipeline...
    python scripts/train_all.py
)

echo Starting Uvicorn at http://127.0.0.1:8000 (Docs: http://127.0.0.1:8000/docs)
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
