@echo off
cd /d "%~dp0"
echo Store: http://127.0.0.1:3000/
echo Admin: http://127.0.0.1:3000/admin
echo Save the admin password shown on first launch. Keep this window open.
node server.js
pause
