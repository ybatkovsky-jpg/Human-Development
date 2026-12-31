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
- Вера провела повторное статическое ревью H2-UX-05 (HEAD `9f65a11`) и выставила `CHANGES_REQUIRED` по H2-R14–H2-R23; текст: `docs/vera/H2-UX-05-REVIEW.md`.
- H2-UX-06 (код и тесты, `11dc3871c717`): replan сохраняет ранее сниженный бюджет и атомарен (rollback при сбое генерации); повтор старой практики проверяется по текущим ограничениям; рекомендация повышения привязана к версии программы, пересчитывается при принятии и аннулируется при новых тревожных данных; измерения проходят диапазоны, проверку типа шкалы, будущих дат и дублей; адаптация считает отдельные местные дни и последние неблагоприятные значения; AI-согласие черновика привязано к recipient key и версии (сервер + UI); выход отзывает серверные JWT через `session_version`, Telegram-сессии требуют `initData` того же пользователя; `writeTelegramCloudToken` возвращает подтверждение и не даёт восстановить сессию после ошибки очистки; `/api/program` разделяет действующую и ожидающую версии; `?date=` и интерфейс показывают 12 полных недель + 6 дней; низкоуровневые UX-замечания (бюджет в настройках, onboarding 390 px, toast, env-текст AI) закрыты. Evidence: `docs/H2-UX-06-ACCEPTANCE.md`.
- Вера провела повторное статическое ревью H2-UX-06 (HEAD `4af6eb7`) и выставила `CHANGES_REQUIRED` по H2-R24–H2-R30 и остаточному LOW (toast); текст: `docs/vera/H2-UX-06-REVIEW.md`.
- H2-UX-07 (код и тесты, `53ee7cf40fe2`): JWT без обязательных claims `ses`/`tg` отклоняются, Telegram-связанная учётная запись требует проверенный initData независимо от claims; AI-согласие через настройки и AI-помощник передаёт и проверяет recipient key + версию, отзыв остаётся безусловным; тревожное измерение после принятого будущего увеличения заменяет его версией с действующим бюджетом, уведомляет и открывает новую рекомендацию; адаптация оценивает все валидные значения окна для тревожных сигналов, исключает будущие timestamp и корректно трактует даты без времени в UTC+14/UTC+10/UTC−12; API отдаёт `plannedBudgetMinutes`, единый расчёт replan-бюджета; неделя собирается по версии, действующей в каждую дату, с пометкой paused и актуальными ограничениями сразу; офлайн-выход показывает предупреждение вместо ложного серверного успеха; мобильный toast перенесён вверх. Evidence: `docs/H2-UX-07-ACCEPTANCE.md`.
- Вера провела статическое ревью H2-UX-07 (HEAD `60b9536`) и выставила `CHANGES_REQUIRED` по H2-R31–H2-R34; текст: `docs/vera/H2-UX-07-REVIEW.md`.
- H2-UX-08 (код и тесты, `f030fea45509`): защита от будущего увеличения после тревожного измерения не зависит от `created_by`; replan переносит связь `createdProgramVersionId` на новую увеличенную версию; date-only «сегодня» сохраняется как детерминированное начало местных суток (никогда не в будущем; тесты на фиксированных часах 08:00/12:00/23:00 в UTC+14/UTC+10/UTC−12, утренний S05=9 учитывается сразу); UI различает три бюджета (действующий, фактический последний запланированный, после пересмотра); день содержит `plannedTotalMinutes`/`pausedMinutes`/`totalMinutes`, приостановленные пункты исключены из актуальной длительности. Evidence: `docs/H2-UX-08-ACCEPTANCE.md`.
- Вера провела статическое ревью H2-UX-08 (HEAD `a4678e9`) и выставила `CHANGES_REQUIRED` по H2-R35 и LOW H2-OBS-01; текст: `docs/vera/H2-UX-08-REVIEW.md`.
- H2-UX-09 (код и тесты, `a01a2ec625e9`): миграция `003_measured_on.sql` — стабильная локальная календарная дата `measured_on` для date-only ввода; дубль одинакового date-only обнаруживается и в тот же день, и на следующий (legacy-строки — по сохранённому timestamp); явные timestamp остаются отдельными измерениями, исторические данные не переписываются; DST-кейсы New_York/Santiago и три часовых пояса проверены; R31/R26 больше не зависят от системного времени (три предыдущих календарных дня). Evidence: `docs/H2-UX-09-ACCEPTANCE.md`.
- Вера провела финальное независимое статическое ревью H2-UX-09 (HEAD `d419a14`) и выставила **ACCEPTED**; `H2-UX-01–09: CLOSED`; текст: `docs/vera/H2-UX-09-REVIEW.md`. Следующий гейт — H2-STG-01 (staging, реальные Telegram/AI, HTTPS, SQLite-миграция на заполненной БД, mobile UAT, security); merge HOLD, production NO-GO.
- H2-STG-01 local production-mode preflight (без внешних доступов): `npm run preflight:staging` на собранном production-сервере с файловой SQLite — 28 проверок PASS (health/config/CSP/static, dev-auth off, signed session, legacy JWT 401, date-only duplicate, logout/SESSION_REVOKED); заполненная БД 001→003 без перезаписи данных и backup integrity_check — автoтест; статически исправлен `.dockerignore` (build-входы возвращены в контекст); локально проверен скомпилированный entry point `node dist/server/server/index.js` (health ok, `/` 200, dev-auth 404). В GitHub Actions (runs 52952846076 / 52952855638) job `docker` **собрал образ и успешно прошёл контейнерный smoke** (health, SPA, dev-auth 404); job `verify` выполнил шаг `preflight:staging` — success. Это не staging: реальные Telegram/AI/HTTPS/compose+volume/mobile UAT/security не проверены. Evidence: `docs/H2-STG-01-PREFLIGHT.md`.

## Проверки

- `npm run typecheck` — PASS (TypeScript 6.0.3, закреплён для совместимости с ESLint parser).
- `npm run lint` — PASS, 0 предупреждений (ESLint 10 + typescript-eslint 8).
- `npm run preflight:staging` (после `npm run build`) — **ok: true, 28 проверок** production-mode на локальном сервере; не staging, см. `docs/H2-STG-01-PREFLIGHT.md`.
- `npm test` — **65/65** в 12 файлах (API 7, security 6, integrations 7, UX remediation 6, h2-ux-06 14, h2-ux-07 10, h2-ux-08 5, h2-ux-09 2, h2-stg-preflight 2, api-client 3, web-telegram 2, backup 1).
- Playwright — **19/19** (15 acceptance H2-UX-04/05/06/07 + 2 полных E2E + 2 visual/a11y); сборка production проходит. Итоговый прогон — 7.0 минуты.
- Ширины 360/390/768/1440 — без горизонтальной прокрутки.
- Axe: все 17 экранов проверены на 360/390/768/1440 px в светлой теме и на 390 px в тёмной; нарушения по WCAG 2.0–2.2 A/AA отсутствуют. Видимые целевые области — ≥44×44 px.
- `npm run perf:smoke` на локальном production-mode: `/api/health` 602.2 RPS (p95 64.1 ms), каталог 240.4 RPS (p95 55.8 ms), 0 ошибок; rate limiting был отключён только для замера; это smoke, не ёмкостная аттестация.
- `npm run db:backup`: `VACUUM INTO` + `PRAGMA integrity_check=ok` (тест).
- `npm ci --no-audit --no-fund` — успешно на чистом `node_modules`; `npm audit --omit=dev`: 0 уязвимостей (после overrides glob 15.0.20).

## Проверено честно

`LOCAL VERIFIED`: приложение, API, SQLite, UI, E2E, production build.
`LOCAL PROTOCOL VERIFIED`: Telegram Bot API/initData и OpenAI-compatible AI через локальные HTTP-двойники.
`STAGING VERIFIED` / `PRODUCTION VERIFIED`: **не присвоены**. Реальный Telegram, HTTPS-домен и AI-ключ/модель не проверялись; Docker image build и контейнерный smoke подтверждены в CI, но `docker compose`/volume persistence и staging-сеть не проверялись.

## Открытые блокеры

1. Реальный Telegram: нужен токен бота, username, HTTPS `APP_URL`, `TELEGRAM_WEBHOOK_SECRET`, webhook и menu button.
2. Реальный AI: ключ OpenAI-совместимого API или установленная модель Ollama.
3. Staging: HTTPS/reverse proxy, production-секреты, реальный browser+Telegram check, внешний backup.
4. Docker: локальный daemon недоступен; CI job `docker` успешно собирает образ и smoke-тестирует контейнер; `docker compose up`, volume persistence, healthcheck и реальная staging-сеть не проверялись.
5. UX/UI-приёмка H2-UX-01–09 закрыта Верой (ACCEPTED). Локальный production-mode preflight выполнен (28 проверок) и миграция 001→003 проверена на синтетической заполненной БД; открыты реальные внешние условия H2-STG-01: HTTPS staging, реальный Telegram Mini App, реальный AI-провайдер, миграция/backup-restore на реальной staging-БД, Docker compose/volume (образ и container smoke уже подтверждены в CI), мобильный UAT Android/iOS, независимый security-аудит и разрешение владельца на merge/запуск.

## Что дальше после доступов

- Заполнить `.env` реальными секретами (не в Git), поднять staging на HTTPS.
- `npx playwright install`/прогнать `npm run test:e2e`; в реальном Telegram пройти `/start`, `/today`, Mini App, deep link, уведомления.
- При наличии реального AI — проверить `/api/ai/status`, consent, запрос и отсутствие автоматических изменений программы.
- Зафиксировать evidenced-статусы `STAGING VERIFIED` и решение владельца о production.
