@echo off
chcp 65001 >nul
cd /d "%~dp0"

where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo Ошибка: Node.js не установлен. Скачайте его с nodejs.org
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo Установка зависимостей...
    call npm install
)

call npm run dev -- --host 127.0.0.1 --open
pause
