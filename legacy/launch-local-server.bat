@echo off
cd /d "%~dp0"
start "" "http://localhost:8000/luke-memorizer.html"
python3 -m http.server 8000
pause
