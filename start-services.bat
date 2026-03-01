@echo off
echo ========================================
echo OncoScope AI Integration - Quick Start
echo ========================================
echo.
echo This script will help you start all required services.
echo.
echo Prerequisites:
echo - Node.js 16+ and npm installed
echo - Python 3.8+ installed
echo - All dependencies installed (npm install, pip install -r requirements.txt)
echo.
pause

echo.
echo Starting services in separate terminal windows...
echo.

REM Check if Node modules are installed
if not exist "node_modules" (
    echo Installing Node dependencies...
    call npm install
)

REM Check if Python packages are installed
if not exist "server\.venv" (
    echo Python virtual environment not found.
    echo Please run: python -m venv server\.venv
    echo Then activate and install: pip install -r requirements.txt
    pause
)

REM Terminal 1: Python AI Service
echo.
echo [1/3] Starting Python FastAPI Service on port 8000...
start cmd /k "cd server && python main.py"

REM Wait a moment for first service to start
timeout /t 3 /nobreak

REM Terminal 2: Node.js Backend Server
echo [2/3] Starting Node.js Backend on port 5000...
start cmd /k "npm run dev"

REM Wait a moment
timeout /t 2 /nobreak

echo.
echo [3/3] Frontend will be served on http://localhost:5173
echo.
echo ========================================
echo Services Starting...
echo ========================================
echo.
echo Python AI Service: http://127.0.0.1:8000
echo Node.js Backend:   http://127.0.0.1:5000
echo Frontend:          http://localhost:5173
echo.
echo To test the API:
echo   curl http://127.0.0.1:8000/health
echo.
echo Press Ctrl+C in any terminal to stop a service
echo.
pause
