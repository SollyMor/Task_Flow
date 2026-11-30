# Выложить Task Flow в интернет

Локальный SQLite в интернете **не работает**. На хостинге нужны **PostgreSQL** и переменные окружения.

Рекомендуемый вариант: **[Vercel](https://vercel.com)** + **[Neon](https://neon.tech)** (бесплатные тарифы для старта).

---

## Быстрый путь без Git (с Windows)

### 1. Регистрация

1. [vercel.com](https://vercel.com) — войти через Google/GitHub.
2. [neon.tech](https://neon.tech) — создать проект → скопировать **Connection string** (PostgreSQL), режим `sslmode=require`.

### 2. База: таблицы

Миграции **не** запускаются на Vercel во время сборки — их нужно применить **один раз** с ПК, когда Neon доступен:

На своём ПК (папка `tmp-app`), **один раз** с подставленной строкой Neon (лучше **direct**, без `-pooler`, из вкладки Neon → Connection):

```powershell
cd C:\Users\T-99\Desktop\sdh\Task_Flow\Task_Flow\tmp-app
$env:DATABASE_URL="postgresql://USER:PASS@HOST/neondb?sslmode=require"
npx prisma migrate deploy --schema=prisma/schema.postgres.prisma
```

Или в Neon → SQL Editor — выполнить файлы из `prisma/migrations/*/migration.sql` по порядку.

### 3. Секреты

Сгенерируй длинную случайную строку (32+ символов) для JWT — это `AUTH_SECRET`.

В Vercel → Project → **Settings → Environment Variables** (для Production):

| Переменная | Значение |
|------------|----------|
| `DATABASE_URL` | строка PostgreSQL из Neon |
| `AUTH_SECRET` | случайный секрет |
| `MAIL_TRANSPORT` | `console` (письма в лог Vercel) |
| `OLLAMA_BASE_URL` | по желанию (см. ниже) |
| `OLLAMA_MODEL` | например `llama3.2` |

### 4. Деплой из папки `tmp-app`

```powershell
cd C:\Users\T-99\Desktop\sdh\Task_Flow\Task_Flow\tmp-app
npx vercel login
npx vercel
```

На вопросы CLI:

- **Root directory** — `.` (текущая `tmp-app`)
- **Build command** — оставить как в `vercel.json`: `npm run vercel-build`

После превью-URL:

```powershell
npx vercel --prod
```

Получишь адрес вида `https://твой-проект.vercel.app` — им можно делиться.

### 5. Проверка

1. Открыть URL → регистрация → `/home`.
2. Создать задание и цель.
3. Если 500 на API — в Vercel → **Deployments → Logs** смотреть ошибку (часто забыли `DATABASE_URL` или миграции).

---

## ИИ (Ollama) в облаке

Сервер `gpu-n-storage-server.netbird.selfhosted` доступен **только в твоей NetBird-сети**. Vercel **не достучится** до него.

Варианты:

- Оставить как есть — в проде работают **запасные** фразы поддержки.
- Поднять Ollama на VPS с **публичным HTTPS** и задать `OLLAMA_BASE_URL`.
- Деплоить всё приложение на **свой VPS** (Docker), где есть и сайт, и NetBird.

---

## Путь через GitHub → Vercel (рекомендуется)

Репозиторий: [github.com/SollyMor/Task_Flow](https://github.com/SollyMor/Task_Flow)

1. Один раз примени миграции к Neon (см. § «База: таблицы» выше).
2. [vercel.com/new](https://vercel.com/new) → **Import** → `SollyMor/Task_Flow`.
3. **Root Directory** — оставь **`.`** (корень репозитория — это уже Next.js-проект, подпапку `tmp-app` указывать не нужно).
4. **Build Command** — подтянется из `vercel.json`: `npm run vercel-build`.
5. **Environment Variables** — таблица в § «Секреты» (`DATABASE_URL`, `AUTH_SECRET`, `MAIL_TRANSPORT=console` и т.д.).
6. **Deploy** → после деплоя открой URL и зарегистрируйся.

Повторные деплои: каждый push в ветку `main` на GitHub собирается Vercel автоматически (если включён Git integration).

---

## Не для постоянного доступа

**ngrok** / **localtunnel** — только демо на пару часов, пока включён твой ПК и `npm run dev`. Для «любой человек в любое время» используй Vercel + Neon.