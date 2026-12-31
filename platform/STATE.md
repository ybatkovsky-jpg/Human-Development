# HUMAN DEVELOPMENT 2.0 — состояние

Дата: 2026-12-31 (Asia/Vladivostok).
Ветка: `feature/human2-platform`; исходный `main`: `871dbdab57dea4abdd2b5bda3f42944f4bd367c0`.
Исследовательское ядро не изменялось; `main` не изменялся.

## Сделано

- H2-00: аудит среды, ограничений и исходной точки; архитектура (`bf10f69`).
- H2-01–H2-08, H2-UX-02, H2-09/H2-10 (локальный контур): работающее приложение `2a824cb`:
  - React 19 + TypeScript + Vite, Fastify 5 + TypeScript, SQLite `node:sqlite`;
  - 7 направлений, 40 импортированных упражнений, 18 платформенных, 30 импортированных метрик + 7 самооценок + 2 отдельные метрики сна, 35 источников, 10 гипотез;
  - профиль, обследование, цели, измерения, программа 90 дней, задания, испытания, адаптация, аналитика/отчёты, уведомления;
  - Telegram initData/HMAC + webhook + бот-команды + дедупликация + доставка;
  - провайдер-независимый AI (`openai`/`ollama`/`none`) с согласием, disclaimer, canRefuse;
  - тёмная/светлая тема и нижняя навигация по H2-UX-01 Веры;
  - экспорт/удаление данных, backup/restore проверка.
- H2-11/H2-12: документация, API-контракт, эксплуатация, безопасность, приёмка, задачи агентов, Docker/CI и скриншоты — `2cb9ef1` (Docker не исполнялся).
- Вера передала H2-UX-01; её независимое статическое ревью H2-UX-03 сохранило `CHANGES_REQUIRED` по UX-01–UX-12 (`docs/vera/H2-UX-03-REVIEW.md`).
- H2-UX-04 (код и тесты, `5fb389f4c60a`): исправлены ограничения и безопасный предпросмотр программы; честное AI-согласие и минимизация контекста; `null`-самооценки без фиктивных измерений; очистка кэша и токенов при 401; доступные модальные окна; рабочая ссылка `/privacy`; черновик onboarding; offline-статусы и блокировка записи; различение отсутствия данных и 0%; статусы AI-соединения; цели ≥44 px; ESLint. Добавлены acceptance-тесты на 17 экранов × 4 ширины и тёмную тему. Evidence: `docs/H2-UX-04-ACCEPTANCE.md`.
- Вера провела повторное статическое ревью H2-UX-04 (HEAD `d984a70`) и выставила `CHANGES_REQUIRED` по H2-R01–H2-R13; текст: `docs/vera/H2-UX-04-REVIEW.md`.
- H2-UX-05 (код и тесты, `52d9f7d6b618`): операционные требования для всех 58 практик и fail-closed фильтрация независимо от направления; replan ограничений с подтверждением, приостановкой несовместимых scheduled-задач и сохранением истории; запрет сокращения протоколов; разделение длительности/качества сна и безопасный отказ от увеличения нагрузки без данных; привязка AI-согласия к получателю и реальная проверка модели; Telegram identity, поколения сессии, безопасное чтение тела ответа, CloudStorage timeouts и очистка черновиков; недельный диапазон, ручное удаление черновика, расширенное покрытие onboarding и target-size. Evidence: `docs/H2-UX-05-ACCEPTANCE.md`.

## Проверки

- `npm run typecheck` — PASS (TypeScript 6.0.3, закреплён для совместимости с ESLint parser).
- `npm run lint` — PASS, 0 предупреждений (ESLint 10 + typescript-eslint 8).
- `npm test` — **32/32** в 7 файлах (API 7, security 6, integrations 7, UX remediation 6, api-client 3, web-telegram 2, backup 1).
- Playwright — **14/14** (10 acceptance H2-UX-04/05 + 2 полных E2E + 2 visual/a11y); сборка production проходит. Итоговый прогон 5.1 минуты.
- Ширины 360/390/768/1440 — без горизонтальной прокрутки.
- Axe: все 17 экранов проверены на 360/390/768/1440 px в светлой теме и на 390 px в тёмной; нарушения по WCAG 2.0–2.2 A/AA отсутствуют. Видимые целевые области — ≥44×44 px.
- `npm run perf:smoke` на локальном production-mode: `/api/health` 602.2 RPS (p95 64.1 ms), каталог 240.4 RPS (p95 55.8 ms), 0 ошибок; rate limiting был отключён только для замера; это smoke, не ёмкостная аттестация.
- `npm run db:backup`: `VACUUM INTO` + `PRAGMA integrity_check=ok` (тест).
- `npm ci --no-audit --no-fund` — успешно на чистом `node_modules`; `npm audit --omit=dev`: 0 уязвимостей (после overrides glob 15.0.20).

## Проверено честно

`LOCAL VERIFIED`: приложение, API, SQLite, UI, E2E, production build.
`LOCAL PROTOCOL VERIFIED`: Telegram Bot API/initData и OpenAI-compatible AI через локальные HTTP-двойники.
`STAGING VERIFIED` / `PRODUCTION VERIFIED`: **не присвоены**. Реальный Telegram, HTTPS-домен, AI-ключ/модель и Docker не проверялись.

## Открытые блокеры

1. Реальный Telegram: нужен токен бота, username, HTTPS `APP_URL`, `TELEGRAM_WEBHOOK_SECRET`, webhook и menu button.
2. Реальный AI: ключ OpenAI-совместимого API или установленная модель Ollama.
3. Staging: HTTPS/reverse proxy, production-секреты, реальный browser+Telegram check, внешний backup.
4. Docker: daemon недоступен, образ/compose не запускались.
5. Повторное независимое ревью Веры нового HEAD H2-UX-05, независимое security-ревью и финальная приёмка владельца.

## Что дальше после доступов

- Заполнить `.env` реальными секретами (не в Git), поднять staging на HTTPS.
- `npx playwright install`/прогнать `npm run test:e2e`; в реальном Telegram пройти `/start`, `/today`, Mini App, deep link, уведомления.
- При наличии реального AI — проверить `/api/ai/status`, consent, запрос и отсутствие автоматических изменений программы.
- Зафиксировать evidenced-статусы `STAGING VERIFIED` и решение владельца о production.
