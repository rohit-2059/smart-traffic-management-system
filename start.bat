@echo off
echo.
echo ==========================================
echo  🚦 Smart Traffic Management System
echo ==========================================
echo.
echo Starting the traffic management server...
echo.
echo Dashboard will be available at:
echo http://localhost:3000
echo.
echo Press Ctrl+C to stop the server
echo.

cd /d "%~dp0"
node server/index.js

pause
