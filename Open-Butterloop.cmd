@echo off
setlocal
cd /d "%~dp0"
set "PORT=4189"
echo Starting Butterloop Send at http://127.0.0.1:4189/
echo Keep this window open while using the site. Press Ctrl+C to stop.
node scripts/open-local.mjs
if errorlevel 1 pause
