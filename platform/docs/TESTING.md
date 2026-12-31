# Тестирование HUMAN DEVELOPMENT 2.0

## Команды

```powershell
cd platform
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run preflight:staging   # после npm run build; локальный production-mode preflight, не staging
npm run perf:smoke
```

Для локального E2E используется установленный Chrome. В CI — Chromium Playwright (`PLAYWRIGHT_CHANNEL=bundled`); установка выполняется workflow `.github/workflows/human2-ci.yml`. В тестовом сервере `npm run start:test` заданы только тестовые Telegram-параметры (`e2e-telegram-bot-token`); это не реальный бот и не staging.

TypeScript закреплён на `6.0.3`: `typescript-eslint` 8.79.0 поддерживает TypeScript `<6.1.0`; TypeScript 7.1.2 был несовместим с parser и блокировал ESLint. Typecheck и production build на 6.0.3 проходят.

## Уровни и результаты

| Уровень | Где | Проверяет |
|---|---|---|
| Unit/service | `tests/integrations.spec.ts` (scheduler, adaptation), `tests/h2-ux-06.spec.ts`, `tests/h2-ux-07.spec.ts`, `tests/h2-ux-08.spec.ts`, `tests/h2-ux-09.spec.ts`, `tests/h2-stg-preflight.spec.ts`, `tests/backup.spec.ts`, `tests/web-telegram.spec.ts` | Идемпотентность, бюджет/версии, достаточность данных адаптации, миграция заполненной БД 001→003, Docker build inputs, бэкап, integrity, подтверждённый результат CloudStorage |
| API/integration | `tests/api.smoke.test.ts` | Полный API-цикл: обследование, программа, задания, измерения, аналитика, испытания, экспорт, удаление |
| Safety matrix | `tests/ux-remediation.spec.ts` | 58 практик × все 127 комбинаций ограничений × 13 недель/90 дней; запрет сокращения протокола; регенерация и адаптация с ограничениями; null-самооценки; replan |
| Client/session | `tests/api-client.spec.ts`, `tests/web-telegram.spec.ts` | Поколения сессии, поздние ответы A после входа B, 401 текущей/старой сессии, ошибка чтения тела как неподтверждённая запись, таймауты CloudStorage |
| Security | `tests/security.spec.ts` | Изоляция пользователей, initData/HMAC, production dev-auth, webhook secret, отсутствие секретов, SQL-параметры |
| Protocol (Telegram/AI) | `tests/integrations.spec.ts` | Локальный HTTP-двойник Telegram API/OpenAI-совместимого API; отсутствие передачи без согласия, минимизация контекста, привязка согласия к получателю, состояния API/модели; не равно реальному внешнему сервису |
| AI consent | `tests/integrations.spec.ts` | Смена provider/endpoint/model инвалидирует согласие; локальный Ollama и внешний провайдер различаются; нет согласия без настроенного получателя |
| H2-UX-06 regressions | `tests/h2-ux-06.spec.ts` | R14 сохранение сниженного бюджета при replan; R15 блокировка повтора после ограничения; R16 устаревшая рекомендация повышения (recompute и аннулирование); R17 диапазоны, будущие даты, дубли, отдельные дни наблюдений; R18 привязка AI-согласия черновика к получателю и версии; R19 отзыв серверных сессий и Telegram identity; R20 атомарность replan; R21 90 дней/6-дневная последняя неделя; R22 current/pending раздельно |
| H2-UX-07 regressions | `tests/h2-ux-07.spec.ts` | R24 строгие claims JWT и обновление БД 001→002; R25 recipient key + версия во всех путях AI-согласия и безусловный отзыв; R26 приостановка уже принятого будущего увеличения при тревожном измерении; R27 все тревожные значения, будущие timestamp, даты в UTC+14/UTC+10/UTC−12; R28 единый расчёт бюджета replan и API `plannedBudgetMinutes`; R29 неделя по дням, актуальные ограничения сразу, пометка paused |
| H2-UX-08 regressions | `tests/h2-ux-08.spec.ts` | R31 принятое увеличение → replan → тревожное измерение → пауза с переносом связи рекомендации; R32 date-only в 08:00/12:00/23:00 в UTC+14/UTC+10/UTC−12 на фиксированных часах, немедленный учёт утреннего замера; R33 API трёх бюджетов 60/50/30; R34 `plannedTotalMinutes`/`pausedMinutes`/`totalMinutes` и исключение приостановленных из активной длительности |
| H2-UX-09 regressions | `tests/h2-ux-09.spec.ts` | R35 стабильная календарная дата `measured_on`: одинаковый date-only ввод в тот же день и на следующий → 409 в четырёх поясах; DST-кейсы New_York/Santiago; явные разные timestamp допускаются, точный дубль 409; исторические строки без `measured_on` сопоставляются по timestamp. R31/R26 используют предыдущие календарные дни вместо сегодняшних 09:00 |
| H2-STG-01 local preflight | `tests/h2-stg-preflight.spec.ts`, `scripts/staging-preflight.ts` | Заполненная БД только с миграцией 001 → применяются 002/003 без перезаписи данных; legacy date-only дубль по timestamp; новые date-only дубли между днями; backup `VACUUM INTO` + integrity_check; `.dockerignore` сохраняет build-входы. Скрипт: собранный production-сервер на файловой SQLite — health/config/CSP/static/dev-auth off/legacy JWT/дубли/logout |
| E2E | `tests/e2e/full-cycle.spec.ts`, `tests/e2e/acceptance.spec.ts` | Полный цикл, 17 экранов на 360/390/768/1440, состояния/ошибки всех шагов onboarding, светлая/тёмная темы 390, axe WCAG 2.0–2.2 AA, цели ≥44 px, focus trap, `/privacy`, черновик, replan ограничений (действующая/будущая версии и бюджет), offline/reconnect, 401 A→B, Telegram identity mismatch, AI-согласие черновика при смене получателя, payload согласия в настройках и AI-помощнике, выход с ошибкой CloudStorage и офлайн-выход |
| Visual/layout | `tests/e2e/visual.spec.ts`, `tests/e2e/acceptance.spec.ts` | Ширины 360/390/768/1440, отсутствие горизонтальной прокрутки, темы |
| Accessibility | `tests/e2e/visual.spec.ts`, `tests/e2e/acceptance.spec.ts` | `@axe-core/playwright`, теги `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; все 17 экранов × 4 ширины + тёмная тема 390 |
| Performance smoke | `scripts/perf-smoke.ts` | Простой HTTP smoke публичных маршрутов; не сертификация мощности |
| Backup | `tests/backup.spec.ts` | Согласованная копия SQLite и `PRAGMA integrity_check` |
| Regression | `npm test` + `npm run test:e2e` | Полный набор |

Фактический прогон перед подготовкой H2-UX-06:

- Vitest: **65 тестов пройдено** в 12 файлах (API 7, security 6, integrations 7, UX remediation 6, h2-ux-06 14, h2-ux-07 10, h2-ux-08 5, h2-ux-09 2, h2-stg-preflight 2, api-client 3, web-telegram 2, backup 1).
- Playwright: **19 тестов пройдено** (15 acceptance H2-UX-04/05/06/07, 2 полных E2E, 2 visual/a11y); итоговый полный прогон — 7.0 минуты. Детали — в [H2-UX-09-ACCEPTANCE.md](H2-UX-09-ACCEPTANCE.md).
- Typecheck: сервер и web без ошибок.
- ESLint 10 + `typescript-eslint` 8: **0 ошибок, 0 предупреждений** (`npm run lint`).
- Production build: успешно; Vite предупреждает о размере JS-бандла (~1 005 kB до gzip) — ограничение производительности, не ошибка сборки.
- `npm run preflight:staging` (после build) — **ok: true, 28 проверок** production-mode на локальном сервере с файловой SQLite; это локальный preflight, не staging. Детали и ограничения — в [H2-STG-01-PREFLIGHT.md](H2-STG-01-PREFLIGHT.md).
- `npm ci --no-audit --no-fund` на чистом `node_modules` — успешно.
- `npm audit --omit=dev` — **0 уязвимостей**.
- `npm run db:backup`: `VACUUM INTO` + `PRAGMA integrity_check=ok` (тест).

## Сквозной сценарий

1. Регистрация (dev-вход в test-контуре; production dev-вход отключён).
2. Первичное обследование: бюджет, цель, приоритеты, необязательная самооценка, структурированные ограничения, интересы, согласия.
3. Предварительный план, исключение отдельных практик, создание версии программы и 14 дней заданий.
4. Выполнение задания, сохранение результата.
5. Замер продолжительности сна `P-SLEEP-HOURS` (отдельно от качества `P-SLEEP-QUALITY`); проверка средней величины на аналитике. Смешанная исследовательская `X03` не трактуется как часы.
6. Цель: создание и отображение.
7. Испытание: старт, самопроверка критериев, рефлексия, завершение.
8. Проверка всех 17 экранов.
9. Явное отсутствие AI-провайдера в окружении.
10. Экспорт JSON (download filename проверен).
11. Удаление аккаунта; после удаления `/app` отправляет на `/login`.

Второй E2E: пропуск задания, повтор, создание разового задания через календарь, добавление упражнения INT-001 как задания.

## Safety matrix

`tests/ux-remediation.spec.ts` проверяет:

- у всех 58 практик есть операционные `ExerciseRequirements`, отдельные от исследовательской классификации; неизвестный ID не считается безопасным;
- для 7 ограничений (`unclear_physical_safety`, `physical_restriction`, `acute_pain_or_illness`, `mental_crisis`, `no_social_contact`, `no_public_exposure`, `no_outdoor_or_equipment`) перебраны все 127 непустых комбинаций;
- для каждой комбинации сгенерированы все 13 недель / 90 дней: ни одна назначенная практика не нарушает требования, дневной бюджет не превышен, длительность каждой практики равна протокольной (сокращения нет); при бюджете 1 минута не назначается ничего;
- после `replanProgramWithConstraints` создаётся новая версия, несовместимые scheduled-задачи отменяются, completed-история остаётся, ограничения сохраняются в профиле, ожидающие рекомендации адаптации аннулируются;
- `no_social_contact` исключает MOR-004/MOR-005 и SOC-006; `no_public_exposure` исключает SOC-006; `no_outdoor_or_equipment` исключает PHY-004/PHY-007 и все практики с `equipmentRequired`/`outdoorRequired`.

## H2-UX-04 / H2-UX-05 / H2-UX-06 / H2-UX-07 / H2-UX-08 / H2-UX-09 acceptance coverage

Подробные матрицы и ограничения: [H2-UX-04-ACCEPTANCE.md](H2-UX-04-ACCEPTANCE.md), [H2-UX-05-ACCEPTANCE.md](H2-UX-05-ACCEPTANCE.md), [H2-UX-06-ACCEPTANCE.md](H2-UX-06-ACCEPTANCE.md), [H2-UX-07-ACCEPTANCE.md](H2-UX-07-ACCEPTANCE.md), [H2-UX-08-ACCEPTANCE.md](H2-UX-08-ACCEPTANCE.md) и [H2-UX-09-ACCEPTANCE.md](H2-UX-09-ACCEPTANCE.md).

Финальная независимая UX-приёмка Веры: **ACCEPTED** по HEAD `d419a14` ([H2-UX-09-REVIEW.md](vera/H2-UX-09-REVIEW.md)); H2-UX-01–09 CLOSED. Следующий гейт — H2-STG-01; staging/security/mobile UAT не проверены.

- 17 скриншотов мобильной ширины 390 px сохранены в `docs/screenshots/h2-ux-04/` (они перегенерированы после H2-UX-09; в скриншотах входа виден тестовый Telegram-способ).
- На каждом экране проверены `h1`, отсутствие горизонтальной прокрутки и axe-нарушений, а также размеры целевых областей; selector включает кнопки, ссылки-кнопки, навигацию, поля, `summary`, textarea и range, а также подписи чекбоксов.
- Onboarding: на всех четырёх ширинах проверяются шаг 0 (required error, заполненное состояние), шаг 1 (required error, заполненное), шаг 2 (смешанные null/числовые самооценки), шаг 3 (предпросмотр, AI-согласие недоступно без провайдера) и успешное создание.
- Отдельные сценарии: focus trap и возврат фокуса, `inert`/`aria-hidden` фона, `/privacy`, черновик (reload, ручное удаление, удаление после создания), replan ограничений и недельный диапазон.
- Offline: запись блокируется, сохранённые данные отличаются от неподтверждённых, предупреждение не снимается до завершения обновления, ошибка чтения тела ответа считается неподтверждённой; reconnect и повторная проверка работают.
- 401 очищает кэш, localStorage-токен, CloudStorage-токен, черновики; после входа B данные A не видны. Отдельный тест: валидный токен A отклоняется при Telegram initData пользователя B. CloudStorage delay/error/timeout проверены unit-тестом.
- H2-UX-06: выход вызывает `POST /api/auth/logout` (инкремент `users.session_version`); даже при ошибке удаления CloudStorage старый токен после перезагрузки не восстанавливается (E2E), а запрос со старым токеном получает 401 `SESSION_REVOKED`. Telegram-сессии требуют валидный initData текущего пользователя на сервере на каждом запросе (401 без него/при другом пользователе).
- H2-UX-06: AI-согласие в черновике хранит recipient key и версию; сервер отклоняет несовпадение (`AI_CONSENT_RECIPIENT_CHANGED`), UI сбрасывает отметку и показывает фактический host получателя; E2E переключает получателя A→B через перехват `/api/ai/status` и проверяет сброс согласия и повторное подтверждение.
- H2-UX-07: старые JWT без claims `ses`/`tg` отклоняются (unit + обновление БД 001→002 с Telegram-пользователем → 401 `INVALID_SESSION`). AI-согласие через настройки и AI-помощник передаёт recipient key + версию, сервер отклоняет несовпадение, отзыв работает без них (API + E2E payload). Тревожное измерение после принятого будущего увеличения создаёт замещающую версию с действующим бюджетом, уведомляет и открывает новую рекомендацию. Утреннее тревожное значение не скрывается вечерним нормальным; будущие timestamp исключаются; даты без времени сохраняют местный день в UTC+14, UTC+10 и UTC−12. Бюджет в модальном подтверждении равен серверному `plannedBudgetMinutes`. Неделя собирается по дням с версией на дату и пометкой paused. Офлайн-выход не выдаёт себя за серверный отзыв.
- H2-UX-08: R31 — после принятого увеличения и последующего replan (created_by='user') связь рекомендации переносится на новую версию, и тревожное измерение всё равно приостанавливает увеличение (v4 с действующим бюджетом, уведомление, новая рекомендация). R32 — date-only замеры проверены на фиксированных часах 08:00/12:00/23:00 в UTC+14/UTC+10/UTC−12: timestamp не в будущем, местный день сохраняется, утренний S05=9 сразу даёт recovery. R33 — API отдаёт действующий 60, последний запланированный 50 и после пересмотра 30. R34 — день содержит `plannedTotalMinutes`, `pausedMinutes`, `totalMinutes` (актуальная длительность активных назначений); UI показывает приостановленные минуты.
- H2-UX-09: миграция `003_measured_on.sql` добавляет стабильную календарную дату date-only ввода; повтор в тот же день и на следующий → 409 `DUPLICATE_MEASUREMENT` в UTC+14/UTC+10/UTC−12/UTC (включая DST-кейсы New_York и Santiago); явные разные timestamp остаются отдельными измерениями; исторические строки не переписываются. R31/R26 больше не зависят от системного времени (три предыдущих календарных дня).
- AI: согласие версионировано и привязано к provider+endpoint+model; при смене получателя недействительно; UI показывает полный перечень до согласия; статус подтверждает не только `/models`/`/api/tags`, но и ответ конкретной модели на фиксированный технический запрос.

## Реальный браузер и production-mode

- `landing` в production-сборке открывается в Chrome с HTTP 200 и CSP; консольных/page-ошибок нет.
- Production dev-auth с валидным JSON возвращает `404 DEV_AUTH_DISABLED` (см. `tests/security.spec.ts`).
- Приложение проверено в Chrome через Playwright при 360, 390, 768, 1440 px; горизонтальной прокрутки нет.
- Axe: все 17 обязательных экранов проверены на 360/390/768/1440 px в светлой теме и на 390 px в тёмной; нарушения по WCAG 2.0–2.2 A/AA отсутствуют. Отдельно проверены видимые целевые области.
- CSP в production разрешает только собственные скрипты и `https://telegram.org`, self-стили, self-connect.
- Реальный Telegram WebView и HTTPS-домен не проверялись; `initData` проверен тестами, протокольным двойником и E2E identity mismatch со статической подписью тестового бота.
- Проверки выполнялись в локальном Chrome; Linux-прогон в GitHub Actions подтверждает сборку/тесты, но не заменяет реальные устройства и Telegram WebView.

## Performance smoke

Запуск: `BASE_URL=http://127.0.0.1:3200 npm run perf:smoke` на локальном production-mode сервере (rate limiting отключён только для замера). Последний замер относится к версии до H2-UX-04/05 и не переоценивался после увеличения бандла.

| Сценарий | Запросов / конкурентность | RPS | p50 | p95 | p99 | Ошибок |
|---|---:|---:|---:|---:|---:|---:|
| `/api/health` | 300 / 20 | 602.2 | 26.1 ms | 64.1 ms | 80.8 ms | 0 |
| `/api/catalog/exercises` | 200 / 10 | 240.4 | 38.7 ms | 55.8 ms | 64.0 ms | 0 |

Это smoke на одной машине; не нагрузочная аттестация, не проверка PostgreSQL/multi-instance и не гарантия SLO.

## Что не проверено

- Реальная внешняя Telegram Bot API/Mini App, токен, webhook, deep links, уведомления.
- Реальный AI-провайдер/модель; проверен только OpenAI-совместимый HTTP-протокол локальным двойником, включая отдельный probe-запрос модели.
- Docker build/run (Docker daemon недоступен).
- Production HTTPS/reverse proxy, реальное резервное копирование вне хоста, APM.
- Независимый пентест, сравнение разных браузеров/устройств.
- Длительная 90-дневная программа на реальных пользователях и отдалённые эффекты.
