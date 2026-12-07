# вдвоём — вопросы и мини-игры для пар (Telegram Mini App)

Каждый отвечает со своего телефона, потом пара вместе смотрит, где совпала. Приложение работает
как Telegram Mini App: вход по подписанным данным Telegram, оплата Premium в Telegram Stars
с автопродлением, уведомления от бота. Сайт (`/`) — лендинг с кнопкой «Открыть в Telegram».

Стек: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Framer Motion · Prisma + PostgreSQL · grammY.

## Быстрый старт (разработка, без Telegram)

```bash
cp .env.example .env          # для локальной разработки BOT_TOKEN можно оставить пустым
npm install
npm run db:migrate            # схема БД
npm run db:seed               # категории, игры, вопросы
npm run dev
```

- `http://localhost:3000/` — лендинг;
- `http://localhost:3000/app?as=1&name=Аня` — Mini App под тестовым пользователем 1 (мок initData подписывается
  сервером **только при NODE_ENV=development**);
- второй партнёр — в другом браузере/профиле: `/app?as=2&name=Макс&start=inv_<код>`;
- `?start=game_<id>`, `?start=premium` — проверить запуск по ссылке; `?theme=dark` — тёмная тема; `?eruda` — консоль eruda.
- Без `BOT_TOKEN` счета Stars заменяются тестовым диалогом «Оплатить», а сообщения бота пишутся в лог сервера.
- `ADMIN_TELEGRAM_IDS=900000001` даёт тестовому пользователю 1 доступ к дашборду `/app/admin`.

## Запуск в Telegram — коротко

1. **Бот.** В [@BotFather](https://t.me/BotFather): `/newbot` → имя и username → получите токен (`BOT_TOKEN`, `BOT_USERNAME`).
2. **Деплой с HTTPS.** Telegram открывает Mini App и шлёт webhook только на `https://`. Подойдёт Vercel, Render,
   Railway, Fly.io или свой сервер за nginx + Let's Encrypt. Нужна PostgreSQL (Neon, Supabase, Railway…).
   Сборка: `npm ci && npx prisma migrate deploy && npm run build`, запуск: `npm start`.
3. **Mini App.** В @BotFather: `/newapp` → выберите бота → название, описание, картинка 640×360 →
   **Web App URL** `https://<ваш-домен>/app` → **short name**, например `play` (это `APP_SHORT_NAME`).
   Ссылки будут вида `https://t.me/<BOT_USERNAME>/play?startapp=inv_ABC123`.
4. **Оплаты Stars** подключать отдельно не нужно (provider_token пустой). Если кнопка «Отправить карточкой»
   (`savePreparedInlineMessage` + `shareMessage`) отвечает ошибкой — включите боту inline-режим (`/setinline`).
5. **Переменные окружения** на хостинге (см. `.env.example`):

   | Переменная | Что это |
   |---|---|
   | `BOT_TOKEN` | токен из @BotFather |
   | `BOT_USERNAME` | username бота без `@` |
   | `APP_SHORT_NAME` | short name из `/newapp` |
   | `WEBHOOK_SECRET` | случайная строка `openssl rand -hex 32` (secret_token webhook и ключ для `/api/cron`) |
   | `DATABASE_URL` | строка подключения PostgreSQL |
   | `PREMIUM_PRICE_STARS` | цена подписки в Stars по умолчанию (дальше меняется в `/app/admin` без релиза) |
   | `NEXT_PUBLIC_SITE_URL` | `https://<ваш-домен>` без слеша |
   | `ADMIN_TELEGRAM_IDS` | ваш Telegram ID (узнать у @userinfobot) — доступ к дашборду |
   | `NEXT_PUBLIC_SUPPORT_TELEGRAM` | username поддержки |
   | `TELEGRAM_TEST_ENV` | `true` — тестовое окружение Telegram |
   | `NEXT_PUBLIC_YM_ID` | Яндекс Метрика (необязательно) |

6. **Webhook и кнопка меню:** откройте `https://<домен>/api/telegram/setup?secret=<WEBHOOK_SECRET>` (или локально
   `npm run bot:setup`) — ставит webhook `https://<домен>/api/telegram/webhook` с `secret_token`, Menu Button
   «Открыть игры» → Mini App, команды `/start /premium /support /paysupport /terms`.
7. **Крон** (истечение подписок, напоминание за 3 дня до списания, winback, «Вопрос дня»):
   на Vercel уже настроен в `vercel.json` (раз в день в 10:05 МСК; задайте `CRON_SECRET`). На другом хостинге:
   `curl -H "Authorization: Bearer $WEBHOOK_SECRET" https://<домен>/api/cron` раз в час или раз в день.
   Доступ к Premium считается по датам, поэтому редкий крон не продлевает и не обрывает доступ.
8. **База на Supabase/Neon с пулером:** для Vercel используйте строку пулера с `?pgbouncer=true&connection_limit=1`.
   Хост пулера берите из Supabase → Connect (у проекта может быть `aws-0-…` или `aws-1-…`; ошибка `tenant/user … not found`
   значит, что кластер не тот). Регион функций Vercel держите рядом с базой (Settings → Functions → Region, у нас `fra1`).
   Проверка после деплоя: `GET /api/health` → `{"ok":true,"db":true,"games":30,"questions":137,…}`.

### Проверка оплат в тестовом окружении Telegram
Создайте отдельного бота в тестовом Telegram (test.telegram.org: на iOS — 10 тапов по «Настройкам» → Accounts →
Login to another account → Test; на Desktop — Shift+Alt+правый клик по «Добавить аккаунт»), задайте `TELEGRAM_TEST_ENV=true`
и выполните `npm run bot:setup`. Stars там бесплатные — проверьте покупку, отключение/включение автопродления, возврат из `/app/admin`
и продление (приходит `successful_payment` с `is_recurring`).

## Тесты

- `npm test` — подпись initData (подмена, чужой токен, срок 24 ч) и полный цикл оплат Stars на локальной БД:
  pre_checkout, первая оплата, продление, повторная доставка, отмена/включение, истечение, winback, возврат, наборы, подарки,
  параллельный первый вход.
- `npm run dev` + `npm run test:e2e` — приложение с записывающим моком `Telegram.WebApp`: ready/expand, MainButton
  (цвет, disabled, progress), SecondaryButton, BackButton, тема и `themeChanged`, haptics, CloudStorage, popups,
  closing confirmation, запуск из меню / по приглашению / по ссылке на игру, оплата и управление подпиской.

## Как устроено

- `src/app/(site)` — лендинг, оферта, политика. `src/app/(tma)` — Mini App: скрипт `telegram-web-app.js`
  в `<head>`, `TelegramProvider` (ready, expand, disableVerticalSwipes, цвета шапки/фона, тема по `colorScheme`
  + `themeChanged`, BackButton), нативные MainButton/SecondaryButton (`useMainButton`), высота — `--tg-viewport-stable-height`,
  отступы — `safeAreaInset`/`contentSafeAreaInset`.
- **Авторизация:** каждый запрос несёт `Authorization: tma <initData>`; сервер (`lib/server/tma.ts`) проверяет
  HMAC-SHA256 с ключом от `BOT_TOKEN` и `auth_date` ≤ 24 ч, иначе 401. `initDataUnsafe` на сервере не используется.
- **Приглашения:** `startapp=inv_<код>` → экран «[Имя] приглашает тебя играть вдвоём» → «Принять».
  `startapp=game_<id>` открывает игру, `gift_<код>` — подарок, `premium` / `subscription` / `winback` — экраны оплаты.
- **Монетизация** (`lib/server/billing.ts`): подписка «Premium для пары» — `createInvoiceLink` (XTR, `subscription_period`
  2592000), `pre_checkout_query` проверяет payload и отсутствие активной подписки, `successful_payment` создаёт/продлевает
  подписку (`is_first_recurring` / `is_recurring`, `subscription_expiration_date`), каждый `telegram_payment_charge_id`
  сохраняется в `payments`. Отключение — `editUserStarSubscription`, возврат — `refundStarPayment`.
  Ещё: «Попросить партнёра», подарок на 30 дней, разовые наборы (Новый год, 18+, Путешествия),
  winback. Пробного периода нет — Premium только после оплаты (или подарком). Цены и A/B-варианты — таблица `app_config` (редактор в `/app/admin`).
- **Бесплатно всегда:** Стартер и «Игра дня» (новая каждый день для всех). Результаты бесплатных игр не закрываются. Рекламы нет.
- **Аналитика:** таблица `events` — `onboarding_done, partner_joined, first_result, paywall_shown,
  purchase, renewal, cancel, reactivate, refund`; дашборд `/app/admin`.
- **Хранилище:** прогресс онбординга и черновики ответов — Telegram CloudStorage.

## Контент
Seed: 12 тем, 31 игра, 148 вопросов. Цифры в текстах берутся из `CONTENT_STATS` (`src/lib/catalog.ts`);
`tests/content.test.ts` следит, чтобы они не превышали реальный контент в базе.
Новые игры добавляются в `prisma/seed.ts`. 3D-эмодзи — Microsoft Fluent Emoji 3D (MIT).
