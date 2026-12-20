@echo off
cd /d "%~dp0\.."
where python >nul 2>&1 && goto run_python
where py >nul 2>&1 && goto run_py
where python3 >nul 2>&1 && goto run_python3
echo Python is required to open Mutational Accessibility at http://localhost:8765
pause
exit /b 1

:run_python
start "" cmd /c "ping -n 2 127.0.0.1 >nul & start http://localhost:8765/"
python -m http.server 8765 --directory web
exit /b 0

:run_py
start "" cmd /c "ping -n 2 127.0.0.1 >nul & start http://localhost:8765/"
py -m http.server 8765 --directory web
exit /b 0

:run_python3
start "" cmd /c "ping -n 2 127.0.0.1 >nul & start http://localhost:8765/"
python3 -m http.server 8765 --directory web
exit /b 0
