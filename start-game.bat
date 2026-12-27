@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js install karein: https://nodejs.org & pause & exit /b)
start "" http://localhost:8000
node server.js
pause
