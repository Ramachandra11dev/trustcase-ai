@echo off
setlocal
set "ROOT=%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

echo Starting TRUSTCASE AI Stack...
echo.

start "ShopNova Demo Store (3000)" /D "%ROOT%" "%ROOT%backend\.venv\Scripts\python.exe" demo-website\server.py
start "TRUSTCASE AI Backend (8000)" /D "%ROOT%backend" "%ROOT%backend\.venv\Scripts\uvicorn.exe" app.main:app --host 127.0.0.1 --port 8000
start "TRUSTCASE AI Frontend (5173)" /D "%ROOT%frontend" cmd /k npm.cmd run dev -- --host 127.0.0.1 --port 5173

echo Waiting 4 seconds for servers to start...
timeout /t 4 /nobreak >nul
start "" "http://127.0.0.1:5173"

echo.
echo All three services launched:
echo   - Frontend:     http://127.0.0.1:5173
echo   - Backend API:  http://127.0.0.1:8000/docs
echo   - ShopNova:     http://127.0.0.1:3000
echo.
pause
