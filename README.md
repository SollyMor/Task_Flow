# KZR / Task Flow

Next.js-приложение с авторизацией, расписанием и задачами (Prisma).

## Локальный запуск

Локально используется **SQLite** (файл `prisma/dev.db`) — Docker и Postgres не нужны.

1. Скопируй `.env.example` → `.env` (или оставь готовый `.env`).
2. Установи зависимости, создай таблицы и (по желанию) демо-пользователя:

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

Открой [http://localhost:3000](http://localhost:3000).

Демо после seed: `demo@taskflow.app` / `TaskFlow123`

Раздел **Цели**: личные цели с привязкой задач из расписания; прогресс считается автоматически. **Получить поддержку** — справа на вкладке «Цели» (ИИ-помощник). Старый раздел «Планы» скрыт (`NEXT_PUBLIC_PLANS_ENABLED=true` чтобы вернуть).

## Деплой в интернет (публичный сайт)

Пошагово: **[DEPLOY.md](./DEPLOY.md)** — Vercel + Neon. Удобнее **GitHub** (`SollyMor/Task_Flow`) → Import в Vercel; можно и **без Git** (`npx vercel` из корня репозитория).

Кратко: PostgreSQL вместо SQLite, `DATABASE_URL` + `AUTH_SECRET` в настройках Vercel, сборка `npm run vercel-build`.
