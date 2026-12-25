@echo off
cd /d "%~dp0"
set "py=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if not exist "%py%" set "py=python"
if exist "spain2026.zip" "%py%" album.py spain2026.zip
"%py%" album.py
pause
