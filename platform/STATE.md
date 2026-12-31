# HUMAN DEVELOPMENT 2.0 — состояние

Дата: 2026-12-31 (Asia/Vladivostok).
Ветка: `feature/human2-platform`; исходный `main`: `871dbdab57dea4abdd2b5bda3f42944f4bd367c0`.
Исследовательское ядро не изменялось; `main` не изменялся.

## Сделано

- H2-00: аудит среды, ограничений и исходной точки; архитектура (`bf10f69`).
- H2-01–H2-08, H2-UX-02, H2-09/H2-10 (локальный контур): работающее приложение `2a824cb`:
  - React 19 + TypeScript + Vite, Fastify 5 + TypeScript, SQLite `node:sqlite`;
  - 7 направлений, 40 импортированных упражнений, 18 платформенных, 30 импортированных метрик + 7 самооценок, 35 источников, 10 гипотез;
  - профиль, обследование, цели, измерения, программа 90 дней, задания, испытания, адаптация, аналитика/отчёты, уведомления;
  - Telegram initData/HMAC + webhook + бот-команды + дедупликация + доставка;
  - провайдер-независимый AI (`openai`/`ollama`/`none`) с согласием, disclaimer, canRefuse;
  - тёмная/светлая тема и нижняя навигация по H2-UX-01 Веры;
  - экспорт/удаление данных, backup/restore проверка.
- H2-11/H2-12: документация, API-контракт, эксплуатация, безопасность, приёмка, задачи агентов, Docker/CI и скриншоты — `2cb9ef1` (Docker не исполнялся).
- Вера передала H2-UX-01 (IA, палитра Clarity & Progress, 17 экранов, состояния, 12 критериев приёмки). Реализация сверена с ней; независимое ревью реализации Верой ожидает отдельного пакета H2-UX-03.

## Проверки

- `npm run typecheck` — PASS.
- `npm test` — **19/19** (API 7, security 6, integrations 5, backup 1).
- Playwright — **4/4** (2 полных E2E + 2 visual/a11y); сборка production проходит.
- Ширины 360/390/768/1440 — без горизонтальной прокрутки.
- Axe WCAG 2 A/AA: критические/серьёзные нарушения не найдены.
- `npm run perf:smoke` на локальном production-mode: `/api/health` 602.2 RPS (p95 64.1 ms), каталог 240.4 RPS (p95 55.8 ms), 0 ошибок; rate limiting был отключён только для замера; это smoke, не ёмкостная аттестация.
- `npm run db:backup`: `VACUUM INTO` + `PRAGMA integrity_check=ok` (тест).
- `npm audit --omit=dev`: 0 уязвимостей (после overrides glob 15.0.20).

## Проверено честно

`LOCAL VERIFIED`: приложение, API, SQLite, UI, E2E, production build.
`LOCAL PROTOCOL VERIFIED`: Telegram Bot API/initData и OpenAI-compatible AI через локальные HTTP-двойники.
`STAGING VERIFIED` / `PRODUCTION VERIFIED`: **не присвоены**. Реальный Telegram, HTTPS-домен, AI-ключ/модель и Docker не проверялись.

## Открытые блокеры

1. Реальный Telegram: нужен токен бота, username, HTTPS `APP_URL`, `TELEGRAM_WEBHOOK_SECRET`, webhook и menu button.
2. Реальный AI: ключ OpenAI-совместимого API или установленная модель Ollama.
3. Staging: HTTPS/reverse proxy, production-секреты, реальный browser+Telegram check, внешний backup.
4. Docker: daemon недоступен, образ/compose не запускались.
5. Независимое security/UX-ревью и финальная приёмка владельца.

## Что дальше после доступов

- Заполнить `.env` реальными секретами (не в Git), поднять staging на HTTPS.
- `npx playwright install`/прогнать `npm run test:e2e`; в реальном Telegram пройти `/start`, `/today`, Mini App, deep link, уведомления.
- При наличии реального AI — проверить `/api/ai/status`, consent, запрос и отсутствие автоматических изменений программы.
- Зафиксировать evidenced-статусы `STAGING VERIFIED` и решение владельца о production.
