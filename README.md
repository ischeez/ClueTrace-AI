# ClueTrace

ClueTrace — OSINT-платформа для проверки доменов и контрагентов. Сервис собирает DNS, RDAP, репутацию VirusTotal и AI-вердикт в единый риск-профиль.

## Возможности

- проверка домена или URL с нормализацией до публичного hostname;
- Risk Score 0–100: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`;
- DNS, RDAP и VirusTotal как независимые источники сигналов;
- AI-вердикт на русском языке с устойчивым fallback, если Gemini недоступен;
- API-key подключение через заголовок `x-api-key`;
- тёмный RU/EN frontend с адаптивом для desktop и mobile.

## Стек

| Слой | Технологии |
|---|---|
| Frontend | React 19, TypeScript, Vite 7, Lucide React |
| Backend | NestJS 11, TypeScript |
| База данных | PostgreSQL 16, Prisma 7 |
| OSINT | DNS, RDAP, VirusTotal API v3 |
| AI | Google Gemini + deterministic fallback |
| Deploy | Docker Compose, nginx |

Документация подпроектов:

- [Frontend](./frontend/README.md)
- [Backend](./backend/README.md)

## Быстрый старт

```bash
docker compose up -d database

cd backend
pnpm install
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run start:dev
```

```bash
cd frontend
npm ci
npm run dev
```

Frontend: `http://localhost:5173`  
Backend: `http://localhost:3011`

## Переменные backend

```env
DATABASE_URL=postgresql://ischez:parol@localhost:5432/name_db
PORT=3011
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
VIRUS_TOTAL_API_KEY=your_virustotal_api_key
GEMINI_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash
```

## API

| Метод | Путь | Описание |
|---|---|---|
| GET | `/health` | Проверка доступности API |
| GET | `/auth/profile` | Проверка API-ключа |
| GET | `/osint/quick-check?domain=example.com` | Полная проверка домена |

Все защищённые запросы передают ключ:

```http
x-api-key: your_api_key
```

## Production

```bash
docker compose up --build
```

