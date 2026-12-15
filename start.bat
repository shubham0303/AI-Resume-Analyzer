@echo off
cd /d "%~dp0"
echo ============================================
echo   Starting AI Resume Analyzer...
echo   URL: http://localhost:3000
echo   Close this window to stop the server.
echo ============================================
start /b cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm.cmd run dev
pause
