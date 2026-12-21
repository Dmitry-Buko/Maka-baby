# Maka Baby — Помощник родителя (PWA)

Ежедневное offline-first PWA-приложение для родителей: учёт кормлений, сна, подгузников, здоровья, роста по нормам ВОЗ, прививок, зубов, прикорма, вех развития, белого шума и умных напоминаний. Поддерживает семейную синхронизацию между устройствами через Supabase.

## Стек

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Offline DB:** Dexie (IndexedDB) + очередь синхронизации
- **Backend / Sync:** Supabase (Auth, Postgres, RLS, Realtime)
- **Уведомления:** Web Push (`web-push`, VAPID) + Telegram Bot API + Vercel Cron
- **Графики:** Recharts
- **Тесты:** Vitest

## Быстрый старт (локально)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Без ключей Supabase приложение полностью работает в локальном offline-режиме (данные хранятся в IndexedDB на устройстве, есть экспорт/импорт JSON-бэкапа).

## Переменные окружения (`.env.local`)

| Переменная | Назначение |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL проекта Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable-ключ Supabase (или устаревший `NEXT_PUBLIC_SUPABASE_ANON_KEY`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Серверный ключ для Cron-диспетчера напоминаний (`/api/reminders/dispatch`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Публичный VAPID-ключ для Web Push |
| `VAPID_PRIVATE_KEY` | Приватный VAPID-ключ для Web Push |
| `VAPID_SUBJECT` | Контакт для VAPID, например `mailto:parents@example.com` |
| `TELEGRAM_BOT_TOKEN` | Токен бота от `@BotFather` (опционально) |
| `TELEGRAM_CHAT_ID` | Chat ID по умолчанию (опционально; можно задать отдельно для семьи в приложении) |
| `CRON_SECRET` | Секрет для запуска `/api/reminders/dispatch` |
| `REMINDERS_TIMEZONE` | Часовой пояс для расписания напоминаний (по умолчанию `Europe/Moscow`) |

Сгенерировать VAPID-ключи:

```bash
npx web-push generate-vapid-keys
```

## Миграции Supabase

Выполните SQL-миграции из `supabase/migrations/` в указанном порядке:

1. `001_initial_schema.sql` — базовые таблицы семей, детей, событий и напоминаний + RLS
2. `002_phase2_health_and_family_rpc.sql` — замеры, прививки, зубы и RPC для создания/присоединения семьи по коду
3. `003_reminders_push_and_telegram.sql` — `push_subscriptions` и поля уведомлений
4. `004_phase3_solids_and_milestones.sql` — таблицы `solid_foods` и `milestones`

## API-маршруты

- `POST /api/push/subscribe` — сохраняет Push-подписку в Supabase (требует JWT авторизованного пользователя, если подключён Supabase)
- `POST /api/push/send` — отправка Push-уведомления (требует `CRON_SECRET` или JWT пользователя)
- `POST /api/telegram/notify` — отправка сообщения в Telegram (требует `CRON_SECRET` или JWT пользователя)
- `GET|POST /api/reminders/dispatch` — Cron-диспетчер напоминаний (требует `CRON_SECRET`; расписание в `vercel.json`: каждые 15 минут)

## Команды

```bash
npm run dev      # запуск в режиме разработки
npm run build    # production-сборка
npm run lint     # ESLint
npm test         # запуск тестов Vitest
npx tsc --noEmit # проверка типов TypeScript
```

## Установка как PWA

- **iPhone (Safari):** «Поделиться» → «На экран „Домой“».
- **Android (Chrome):** меню `⋮` → «Установить приложение».
