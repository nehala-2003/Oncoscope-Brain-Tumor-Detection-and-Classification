@echo off
REM OncoScope AI Integration Setup Script
REM This script checks prerequisites and installs dependencies

echo.
echo =========================================
echo OncoScope AI Integration Setup
echo =========================================
echo.

REM Check Node.js
echo [1/5] Checking Node.js...
node --version > nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed
    echo Download from: https://nodejs.org/
    pause
    exit /b 1
)
echo OK: Node.js is installed

REM Check Python
echo [2/5] Checking Python...
python --version > nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed
    echo Download from: https://www.python.org/
    pause
    exit /b 1
)
echo OK: Python is installed

REM Check npm
echo [3/5] Checking npm...
npm --version > nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: npm is not installed
    pause
    exit /b 1
)
echo OK: npm is installed

REM Install Node dependencies
echo [4/5] Installing Node.js dependencies...
if not exist "node_modules" (
    echo Installing packages from package.json...
    call npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install Node dependencies
        pause
        exit /b 1
    )
) else (
    echo Node dependencies already installed
)

REM Install Python dependencies
echo [5/5] Installing Python dependencies...
cd server
if not exist "venv" (
    echo Creating Python virtual environment...
    call python -m venv venv
    if %errorlevel% neq 0 (
        echo ERROR: Failed to create virtual environment
        cd ..
        pause
        exit /b 1
    )
    
    REM Activate venv and install packages
    echo Activating virtual environment and installing packages...
    call venv\Scripts\activate.bat
    call pip install -r requirements.txt
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install Python dependencies
        cd ..
        pause
        exit /b 1
    )
) else (
    echo Python virtual environment already exists
    call venv\Scripts\activate.bat
    echo Verifying Python dependencies...
    pip install -r requirements.txt
)
cd ..

echo.
echo =========================================
echo Setup Complete!
echo =========================================
echo.
echo Next steps:
echo 1. Open 3 terminal windows
echo.
echo Terminal 1 - Python AI Service:
echo   cd server
echo   venv\Scripts\activate.bat
echo   python main.py
echo.
echo Terminal 2 - Node.js Server:
echo   npm run dev
echo.
echo Terminal 3 - Open browser:
echo   http://localhost:5173
echo.
echo For more details, see SETUP.md or QUICK_REFERENCE.md
echo.
pause
