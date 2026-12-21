#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v npm &> /dev/null; then
    echo "Ошибка: Node.js не установлен. Установите nodejs и npm."
    read -p "Нажмите Enter..."
    exit 1
fi
if [ ! -d "node_modules" ]; then
    echo "Установка зависимостей..."
    npm install
fi
npm run dev -- --host 127.0.0.1 --open
