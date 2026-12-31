# Развёртывание HUMAN DEVELOPMENT 2.0

## 1. Требования

- Node.js **24+** (используется встроенный `node:sqlite`).
- npm 11+.
- Chrome для локальных Playwright-тестов (в CI можно использовать Chromium Playwright).
- Для реального Telegram Mini App: бот, токен, username, HTTPS-домен и настроенный webhook.
- Для AI: либо ключ OpenAI-совместимого провайдера, либо локальный Ollama с установленной моделью.

## 2. Локальная разработка

```powershell
cd platform
npm install
Copy-Item .env.example .env
# отредактируйте SESSION_SECRET; при необходимости Telegram/AI
npm run dev
```

- UI: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:3001`
- SQLite: `data/human2.db` (создаётся автоматически, игнорируется Git)
- В development без `.env` используется временный `SESSION_SECRET`; сессии не переживут перезапуск сервера. Для воспроизводимой сессии задайте секрет.

Dev-вход (`ALLOW_DEV_AUTH=true`) разрешён только при `NODE_ENV !== production`. В production он принудительно выключен.

## 3. Production-сборка локально

```powershell
$env:NODE_ENV='production'
$env:SESSION_SECRET='<уникальная строка не короче 32 символов>'
$env:PORT='3000'
$env:HOST='127.0.0.1'
$env:APP_URL='https://your-domain.example'
npm run build
node dist/server/server/index.js
```

Проверьте `GET /api/health`. Статика отдаётся из `dist/web`; `GET /api/auth/dev` должен вернуть 404.

Локальный production-mode preflight (не заменяет staging): после `npm run build` выполните `npm run preflight:staging`. Скрипт поднимает собранный сервер на локальном порту с файловой SQLite, production CSP, отключённым dev-входом и подписанной сессией, проверяет `/api/health`, `/api/config`, `/`, `/privacy`, статический ассет, отказ legacy-JWT, date-only дубль, выход и отзыв токена. Подробности и границы применимости — в [H2-STG-01-PREFLIGHT.md](H2-STG-01-PREFLIGHT.md).

Обязательные production-переменные:

| Переменная | Назначение |
|---|---|
| `NODE_ENV=production` | Включает CSP/security headers, отключает dev-вход |
| `SESSION_SECRET` | 32+ символа; без него сервер не стартует |
| `APP_URL` | Публичный HTTPS-адрес приложения и Telegram Mini App |
| `DATABASE_PATH` | Путь к файлу SQLite (в Docker — `/app/var/human2.db`) |
| `SEED_DIR` | Каталог seed-файлов (`data` или `/app/seed` в Docker) |
| `HOST`, `PORT` | Адрес прослушивания; за proxy слушайте внутренний интерфейс |
| `CORS_ORIGIN` | При необходимости явный origin; по умолчанию `APP_URL` |
| `ALLOW_DEV_AUTH=false` | Обязательно в production |

Дополнительные переменные: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`, `SCHEDULER_ENABLED`, `SCHEDULER_INTERVAL_MS`.

## 4. Telegram Mini App и бот

1. Создайте бота через BotFather и получите токен. Не коммитьте токен.
2. Укажите в окружении `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` и HTTPS `APP_URL`.
3. Установите webhook:

```bash
curl -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H 'content-type: application/json' \
  -d '{"url":"https://your-domain.example/api/telegram/webhook","secret_token":"<TELEGRAM_WEBHOOK_SECRET>"}'
```

4. В BotFather настройте Mini App/menu button на `https://your-domain.example` (или `/app`). Для глубоких ссылок используйте `https://t.me/<bot>?startapp=open` / `task_<id>`; сервер проверяет `initData`, а клиент читает `start_param`.
5. Проверьте цепочку: `/start` → кнопка Mini App → согласие → обследование → `/today` → уведомление. Это нужно сделать в реальном Telegram и пометить как `STAGING VERIFIED`; в текущей среде это **не выполнено**.

Важно: webhook требует секрета. Без `TELEGRAM_WEBHOOK_SECRET` маршрут возвращает 503; с неверным заголовком — 401. Исходящие уведомления имеют `dedupe_key`, атомарный claim `pending → sending`, ограничение попыток и не отправляются повторно после успешной доставки. Входящие updates дедуплицируются по `update_id`.

## 5. AI

```env
# Внешний OpenAI-совместимый API
AI_PROVIDER=openai
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=<model>
AI_API_KEY=<key>

# Локальный Ollama (если установлена модель)
AI_PROVIDER=ollama
AI_BASE_URL=http://127.0.0.1:11434
AI_MODEL=<installed-model>
```

AI доступен пользователю только после отдельного согласия. AI-ответы — интерпретация, не меняют программу автоматически. При `AI_PROVIDER=none` UI явно показывает, что провайдер не настроен; это не считается работающей AI-интеграцией. В текущей среде внешний AI не проверен; протокол OpenAI-совместимого вызова проверен локальным HTTP-двойником.

## 6. Docker

Локальный Docker daemon в среде не работает, поэтому `docker compose up` здесь не запускался. При этом GitHub Actions (workflow `human2-ci.yml`, job `docker`) **собирает образ `platform/Dockerfile` и smoke-тестирует контейнер**: `/api/health` → ok, `/` → 200 HTML с `id="root"`, production dev-вход → 404. Подтверждённые прогоны: push run `52952846076` и PR run `52952855638` (успешные job `docker`). Артефакты и команда:

```powershell
cd platform
docker compose up --build
```

Перед запуском задайте `SESSION_SECRET` и корректный `APP_URL`; не используйте dev-вход. Образ монтирует `human2_data` в `/app/var`, seed-данные лежат отдельно в `/app/seed`. Это не заменяет staging-проверку.

При статическом разборе .dockerignore найден и исправлен дефект: из build context исключались `src/web`, `tsconfig*.json` и `vite.config.ts`, необходимые для `npm run build` внутри образа. Теперь эти build-входы остаются в контексте; тест `tests/h2-stg-preflight.spec.ts` закрепляет это. CI-сборка образа и контейнерный smoke уже подтверждены; `docker compose up`, монтирование `human2_data` с сохранением между перезапусками, healthcheck и внешняя staging-сеть всё ещё требуют проверки на машине с daemon.

## 7. Backup и восстановление

```powershell
npm run db:backup
# копия: backups/human2-<timestamp>.db
```

`VACUUM INTO` создаёт согласованную копию SQLite; после создания выполняется `PRAGMA integrity_check`. Автотест `tests/backup.spec.ts` создаёт БД, наполняет каталог, делает копию и проверяет `integrity_check=ok` и количество строк.

Восстановление (обязательно на копии/стенде, не поверх production без согласования):

1. Остановите приложение.
2. Сохраните текущий файл БД и WAL-файлы.
3. Замените файл БД проверенной копией.
4. Запустите приложение; проверьте `/api/health`, вход и выборочно личные данные.
5. Не удаляйте оригинал до успешной проверки.

Для production нужен внешний регулярный backup с шифрованием и проверкой восстановления; скрипт приложения этого не заменяет.

## 8. Staging-чеклист (ещё не выполнен)

- [ ] HTTPS-домен и reverse proxy/WSGI-эквивалент для Node.
- [ ] Миграция `001 → 003` на копии реальной заполненной БД staging и backup → restore на отдельном стенде (локальный синтетический тест есть).
- [ ] Production `SESSION_SECRET` в секрет-хранилище, не в Git.
- [ ] `NODE_ENV=production`, `ALLOW_DEV_AUTH=false`.
- [ ] Реальный Telegram-бот, webhook secret, Mini App menu button.
- [ ] Проверка реального входа, `/start`, `/today`, уведомлений и deep link.
- [ ] Реальный AI провайдер или явно выключенный AI с сообщением в UI.
- [ ] Backup + restore на отдельном стенде.
- [ ] Production browser check с CSP и HTTPS.
- [ ] Независимое code/security review.
- [x] Docker image build и контейнерный smoke в GitHub Actions (job `docker`: health, SPA, dev-auth 404).
- [ ] `docker compose up` с volume persistence, healthcheck и параметрами реального staging на машине с daemon.

Локальный production-mode preflight (`npm run preflight:staging`) уже пройден: 28 проверок, включая health/config/CSP/static, отключённый dev-вход, legacy-JWT, date-only дубли и отзыв сессии. Он **не** проверяет реальный Telegram, HTTPS, AI-провайдера, Docker и мобильный WebView; см. [H2-STG-01-PREFLIGHT.md](H2-STG-01-PREFLIGHT.md).
