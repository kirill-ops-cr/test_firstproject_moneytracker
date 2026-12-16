@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Potok - local server
echo.
echo   Поток запускается: http://127.0.0.1:8765/
echo   Не закрывайте это окно, пока пользуетесь приложением.
echo   Остановить сервер: Ctrl+C или закрыть окно.
echo.
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8765/'"
python -m http.server 8765 --bind 127.0.0.1
echo.
echo Сервер остановлен.
pause
