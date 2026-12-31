# H2-STG-01 — локальный preflight и что остаётся для staging

**Статус:** локальный production-mode preflight выполнен; Docker image build и контейнерный smoke подтверждены в GitHub Actions; **staging-приёмка H2-STG-01 не начата и не закрыта** — для неё нужны внешние доступы (HTTPS-домен, реальный Telegram-бот, реальный AI-провайдер/модель, реальная staging-БД и мобильный WebView). UX-приёмка H2-UX-01–09 уже закрыта Верой (`ACCEPTED`), это отдельный следующий гейт.

Дата: 2026-12-31. Ветка: `feature/human2-platform`. `main` не изменялся. Merge — HOLD, production — NO-GO.

## 1. Что уже проверено локально в production-режиме

Команда (после `npm run build`, который обязателен):

```powershell
cd platform
npm run build
npm run preflight:staging
```

`scripts/staging-preflight.ts` поднимает **настоящий собранный production-сервер** (`NODE_ENV=production`, `ALLOW_DEV_AUTH=false`, сильный `SESSION_SECRET`, CSP/security headers, файловая SQLite, статика из `dist/web`) на локальном эфемерном порту и проверяет HTTP-стек через `fetch`. Результат последнего прогона: **`ok: true`, 28 проверок**. Это **не** staging, не HTTPS и не реальный Telegram/AI: dev-пользователь и подписанная сессия создаются напрямую в файловой БД, потому что production-вход через dev запрещён, а настоящий Telegram initData в локальной среде недоступен.

| Проверка | Результат |
|---|---|
| `GET /api/health` — 200, `status=ok`, `database=sqlite`, каталог 7 направлений / 58 упражнений / 39 метрик | PASS |
| `GET /api/config` — 200, `devAuthEnabled=false`, AI `provider=none`, секрет не раскрывается | PASS |
| `POST /api/auth/dev` — 404 `DEV_AUTH_DISABLED` | PASS |
| `GET /api/me` без токена — 401 | PASS |
| `GET /api/me` с подписанной сессией — 200, пользователь совпадает | PASS |
| Legacy-JWT без `ses`/`tg` — 401 `INVALID_SESSION` | PASS |
| `GET /api/program` — 200, форма `program: null, pendingVersion: null` для пользователя без программы | PASS |
| `POST /api/measurements` (date-only) — 201, `measuredOn` заполнен; повтор — 409 `DUPLICATE_MEASUREMENT` | PASS |
| `GET /` — 200 HTML; production CSP с `default-src 'self'`; `X-Content-Type-Options: nosniff` | PASS |
| `GET /privacy` — 200 HTML (SPA fallback); собранный JS-ассет отдаётся (200) | PASS |
| `POST /api/auth/logout` — 200; старый токен после выхода — 401 `SESSION_REVOKED` | PASS |

Дополнительно `npm test` (включая `tests/h2-stg-preflight.spec.ts`, 2 теста) — **65/65** в 12 файлах; `npm run typecheck`, `npm run lint` (0 предупреждений) и `npm run build` — PASS.

## 2. Миграция 001 → 003 на заполненной базе

`tests/h2-stg-preflight.spec.ts` создаёт файловую БД, применяет только `001_init.sql` (как прежняя версия приложения), заполняет её:

- каталог (7 направлений / 58 упражнений / 39 метрик);
- пользователь и профиль, программа и версии, задачи/экземпляры, выполненный результат;
- legacy-измерение «дата без времени», сохранённое прежней версией как `2026-06-15T12:00:00.000Z` (`measured_on IS NULL`), и отдельное явно заданное время;
- legacy-рекомендация.

Затем `runMigrations` применяет **`002_session_version.sql` и `003_measured_on.sql`**. Проверено:

- счётчики всех таблиц до/после совпадают; `users.session_version` существующего пользователя = 0;
- `measurements.measured_on` добавлена; историческая строка сохраняет `measured_at = 2026-06-15T12:00:00.000Z` и `measured_on = NULL` — история не переписывается;
- повторный date-only ввод за `2026-06-15` после обновления распознаётся как дубль через сохранённый timestamp → 409 `DUPLICATE_MEASUREMENT`;
- явно указанное время (`20:00:00Z`) в тот же день допускается как отдельное измерение;
- новое date-only измерение получает `measured_on = 2026-06-15`, а его повтор на следующий календарный день → 409;
- `VACUUM INTO`-бэкап обновлённой БД проходит `PRAGMA integrity_check=ok`, количество строк и legacy-строка в копии совпадают.

Остаточная неблокирующая неоднозначность (отмечена Верой): старые записи не различают date-only и явное время, поэтому legacy-совместимое сопоставление по timestamp может дать ложное совпадение/несовпадение в нетипичных случаях. На реальном staging нужно повторить миграцию на копии заполненной БД и смешанных сценариях ввода; автоматическая перезапись истории не делается.

## 3. Docker: build и контейнерный smoke в CI

Локальный Docker daemon в среде недоступен, поэтому `docker compose up` здесь не выполнялся. Однако GitHub Actions workflow `human2-ci.yml` теперь содержит job `docker`, который на `ubuntu-latest`:

1. собирает образ: `docker build -t human2:ci platform` (реальный multi-stage `Dockerfile`, `npm ci` в build и `npm ci --omit=dev` в runtime);
2. запускает контейнер с `NODE_ENV=production`, `ALLOW_DEV_AUTH=false`, сильным `SESSION_SECRET`, без Telegram-токена и AI;
3. проверяет `/api/health` → ok, `/` → 200 HTML с `id="root"`, `POST /api/auth/dev` → 404; при ошибке печатает логи и удаляет контейнер.

Подтверждённые прогоны: push run **52952846076** и PR run **52952855638** — job `docker` **success**. Тот же workflow теперь выполняет `npm run preflight:staging` в job `verify` после сборки — шаг **success**.

При статическом разборе ранее найден и исправлен дефект `.dockerignore`: из build context исключались `src/web`, `tsconfig*.json` и `vite.config.ts`, без которых `npm run build` (`vite build` + `tsc -p tsconfig.server.json`) внутри образа не мог бы собрать приложение. Теперь эти входные файлы остаются в контексте; исключаются только локальные артефакты, секреты, тесты/документация и локальные БД. `tests/h2-stg-preflight.spec.ts` закрепляет это правило и наличие обязательных файлов Docker-сборки.

Дополнительно локально проверен скомпилированный entry point (тот же CMD, что в Dockerfile): `node dist/server/server/index.js` с production-переменными и файловой SQLite — `/api/health` → ok (58 упражнений / 39 метрик), `/` → 200 HTML с `id="root"`, `POST /api/auth/dev` → 404.

`docker-compose.yml`, монтирование `human2_data` в `/app/var` с сохранением между перезапусками, healthcheck и параметры реального staging всё ещё требуют проверки на машине с daemon.

В CORS `allowedHeaders` добавлен `x-telegram-init-data`: при размещении фронтенда на отдельном origin (нестандартная конфигурация) браузерный preflight не заблокирует обязательный заголовок Telegram-сессии.

## 4. Что должна подтвердить реальная H2-STG-01

- [ ] HTTPS-домен, reverse proxy/TLS, корректные `APP_URL`, HSTS/заголовки за прокси; при необходимости — `trustProxy`/IP-лимиты (сейчас `trustProxy: false`).
- [ ] Production `SESSION_SECRET` в секрет-хранилище; `ALLOW_DEV_AUTH=false`, `NODE_ENV=production`.
- [ ] Реальный Telegram-бот: `TELEGRAM_BOT_TOKEN`, username, webhook secret/menu button; `/start`, `/today`, Mini App login, проверка identity, уведомления, deep link, выход.
- [ ] Реальный AI-провайдер или Ollama: запрос, согласие на точного получателя, отказ, недоступность/ошибка провайдера, отсутствие автоматических изменений программы.
- [ ] Миграция `001 → 003` на копии **реальной заполненной** staging/production-БД и проверка backup → restore на отдельном стенде (локальный тест на синтетической заполненной БД уже есть).
- [x] Docker image build и контейнерный smoke в GitHub Actions (job `docker`: health, SPA, dev-auth 404).
- [ ] `docker compose up`, volume persistence, healthcheck и реальные staging-параметры на машине с daemon.
- [ ] Мобильный UAT в реальных Telegram WebView на Android и iOS.
- [ ] Независимый security-аудит/пентест, решение владельца по JWT-хранению, внешний backup, APM/мониторинг.
- [ ] Сквозной сценарий: регистрация → программа → задания → аналитика → адаптация → экспорт/удаление.

До выполнения этих пунктов `STAGING VERIFIED` не присваивается, merge остаётся **HOLD**, production — **NO-GO**, научная приёмка HD-16 не меняется.
