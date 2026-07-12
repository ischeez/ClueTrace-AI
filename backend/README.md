# ClueTrace — Backend

NestJS API для проверки доменов, расчёта Risk Score, AI-вердикта и сохранения истории сканов в PostgreSQL.

## Стек

- NestJS 11 + TypeScript
- Prisma 7 + PostgreSQL 16
- DNS, RDAP, VirusTotal API v3
- Google Gemini с fallback-вердиктом
- API-key авторизация через `x-api-key`

## Переменные окружения

```env
DATABASE_URL=postgresql://ischez:parol@localhost:5432/name_db
PORT=3011
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
VIRUS_TOTAL_API_KEY=your_virustotal_api_key
GEMINI_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash
```

## Запуск

```bash
docker compose up -d database

cd backend
pnpm install
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run start:dev
```

Production:

```bash
pnpm run build
pnpm run start:prod
```

## API

| Метод | Путь | Авторизация | Описание |
|---|---|---|---|
| GET | `/health` | нет | Health check |
| GET | `/auth/profile` | `x-api-key` | Профиль владельца ключа |
| GET | `/osint/quick-check?domain=example.com` | `x-api-key` | Анализ и сохранение результата |

Legacy route `/osint/osint/quick-check` оставлен для совместимости.

## Pipeline

```text
URL/domain
  -> нормализация hostname
  -> DNS lookup
  -> RDAP возраст и регистратор
  -> VirusTotal reputation
  -> Risk Score
  -> AI verdict
  -> ScanHistory
```

## Модели

| Модель | Назначение |
|---|---|
| `User` | владелец API-ключа |
| `Company` | домен, IP, RDAP и текущий риск |
| `ScanHistory` | история проверок пользователя |
| `Vulnerability` | расширение под технические находки |
| `WhiteList` | доверенные домены |
