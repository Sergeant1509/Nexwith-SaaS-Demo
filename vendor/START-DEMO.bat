@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or newer is required. Install it from https://nodejs.org/ first.
  pause
  exit /b 1
)
 echo Janta Dhaba - Nexwith Demo
 echo Open http://localhost:3000/demo in your browser.
 echo Keep this window open while presenting.
 node server.js
 pause
