@echo off
title Atos Home - Demo
cd /d "%~dp0"
echo.
echo   ATOS HOME - Demo del prototipo beta
echo   Abriendo http://localhost:8080  (cierra esta ventana para detener la demo)
echo.
start "" /min cmd /c "timeout /t 2 >nul & start "" http://localhost:8080"
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 8080 --bind 127.0.0.1
) else (
  py -m http.server 8080 --bind 127.0.0.1
)
pause
