# ClueTrace — Frontend

React-интерфейс для подключения API-ключа, запуска OSINT-проверки и отображения риск-отчёта по домену.

## Стек

- React 19 + TypeScript
- Vite 7
- Lucide React
- dark-only CSS design system
- RU/EN локализация
- nginx для production

## Запуск

```bash
cd frontend
npm ci
npm run dev
```

Приложение откроется на `http://localhost:5173`. В dev-режиме `/api` проксируется на `http://localhost:3011`.

## Переменные

```env
VITE_API_URL=/api
```

Для отдельного backend API:

```env
VITE_API_URL=https://api.example.com
```

## Проверка

```bash
npm run check
npm run build
```

## Клиентская логика

- `ApiClient` добавляет `x-api-key`, таймаут и нормальные ошибки сети/API;
- `ApiResponseParser` валидирует ответы backend перед рендером;
- `DomainValidator` принимает URL или домен и нормализует hostname;
- история сканов хранится локально, но сбой storage не ломает анализ.
