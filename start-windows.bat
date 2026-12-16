@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed yet.
  echo Please install it from https://nodejs.org  ^(click the LTS button^), then double-click this file again.
  echo.
  pause
  exit /b
)
if not exist node_modules (
  echo Setting things up for the first time - this takes a minute...
  call npm install
)
if not exist .env copy env.example .env >nul
start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
node server.js
pause
