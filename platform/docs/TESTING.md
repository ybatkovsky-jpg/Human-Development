# Тестирование HUMAN DEVELOPMENT 2.0

## Команды

```powershell
cd platform
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run perf:smoke
```

Для локального E2E используется установленный Chrome. В CI — Chromium Playwright (`PLAYWRIGHT_CHANNEL=bundled`); установка выполняется workflow `.github/workflows/human2-ci.yml`.

TypeScript закреплён на `6.0.3`: `typescript-eslint` 8.79.0 поддерживает TypeScript `<6.1.0`; TypeScript 7.1.2 из исходной установки несовместим с parser и блокировал ESLint. Typecheck и production build на 6.0.3 проходят.

## Уровни и результаты

| Уровень | Где | Проверяет |
|---|---|---|
| Unit/service | `tests/integrations.spec.ts` (scheduler, adaptation), `tests/backup.spec.ts` | Идемпотентность, бюджет/версии, бэкап, integrity |
| API/integration | `tests/api.smoke.test.ts` | Полный API-цикл после регистрации: обследование, программа, задания, измерения, аналитика, испытания, экспорт, удаление |
| UX remediation | `tests/ux-remediation.spec.ts` | Нулевые самооценки без измерений, обязательный ответ об ограничениях, блокировка опасных направлений, предпросмотр и исключения, различение «нет данных» и 0% |
| Security | `tests/security.spec.ts` | Изоляция пользователей, initData/HMAC, production dev-auth, webhook secret, отсутствие секретов, SQL-параметры |
| Protocol (Telegram/AI) | `tests/integrations.spec.ts` | Локальный HTTP-двойник Telegram API/OpenAI-совместимого API; отсутствие передачи без согласия, минимизация контекста, четыре состояния соединения AI; не равно реальному внешнему сервису |
| E2E | `tests/e2e/full-cycle.spec.ts`, `tests/e2e/acceptance.spec.ts` | Реальный браузер: полный цикл, 17 экранов на 360/390/768/1440, светлая/тёмная темы 390, axe WCAG 2.0–2.2 AA, цели ≥44 px, модальный focus trap, `/privacy`, черновик onboarding, offline/reconnect, 401 и смена A→B с CloudStorage-двойником |
| Visual/layout | `tests/e2e/visual.spec.ts`, `tests/e2e/acceptance.spec.ts` | Ширины 360/390/768/1440, отсутствие горизонтальной прокрутки, светлая/тёмная темы |
| Accessibility | `tests/e2e/visual.spec.ts`, `tests/e2e/acceptance.spec.ts` | `@axe-core/playwright`, теги `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; все 17 экранов на всех четырёх ширинах и в тёмной теме на 390 px |
| Performance smoke | `scripts/perf-smoke.ts` | Простой HTTP smoke публичных маршрутов; не сертификация мощности |
| Backup | `tests/backup.spec.ts` | Согласованная копия SQLite и прохождение `PRAGMA integrity_check` |
| Regression | `npm test` + `npm run test:e2e` после изменений | Полный набор |

Фактический прогон перед подготовкой H2-UX-04:

- Vitest: **22 теста пройдено** (API 7, security 6, integrations 5, UX remediation 3, backup 1).
- Playwright: **11 тестов пройдено** (7 acceptance H2-UX-04, 2 полных E2E-сценария, 2 visual/a11y); итоговый полный прогон — 5.3 минуты.
- Typecheck: сервер и web без ошибок.
- ESLint 10 + `typescript-eslint` 8: **0 ошибок, 0 предупреждений** (`npm run lint`).
- Production build: успешно; Vite предупреждает о размере JS-бандла (~991 kB до gzip) — это ограничение производительности, не ошибка сборки.
- `npm ci --no-audit --no-fund` на чистом `node_modules` — успешно.
- `npm audit --omit=dev` — **0 уязвимостей**.
- `npm run db:backup`: `VACUUM INTO` + `PRAGMA integrity_check=ok` (тест).

## Сквозной сценарий

1. Регистрация (dev-вход в test-контуре; production dev-вход отключён).
2. Первичное обследование: бюджет, цель, приоритеты, необязательная самооценка, структурированные ограничения, интересы, согласия.
3. Предварительный план, исключение отдельных практик, создание версии программы и 14 дней заданий.
4. Выполнение задания, сохранение результата.
5. Замер сна X03; проверка средней величины на аналитике.
6. Цель: создание и отображение.
7. Испытание: старт, самопроверка критериев, рефлексия, завершение.
8. Проверка всех 17 экранов.
9. Явное отсутствие AI-провайдера в окружении.
10. Экспорт JSON (download filename проверен).
11. Удаление аккаунта; после удаления `/app` отправляет на `/login`.

Второй E2E: пропуск задания, повтор, создание разового задания через календарь, добавление упражнения INT-001 как задания.

## H2-UX-04 acceptance coverage

Подробная матрица UX-01–UX-12, файлы, тесты и ограничения — в [H2-UX-04-ACCEPTANCE.md](H2-UX-04-ACCEPTANCE.md).

- 17 скриншотов мобильной ширины 390 px сохранены в `docs/screenshots/h2-ux-04/`.
- На каждом экране проверены `h1`, отсутствие горизонтальной прокрутки и axe-нарушений, а также размеры целевых областей.
- Отдельные сценарии: фокус и `inert`/`aria-hidden` фона в модальном окне, восстановление фокуса после Escape; переход из настроек на `/privacy`.
- Черновик onboarding переживает reload и удаляется после создания программы; шаг и значения восстанавливаются.
- Offline блокирует запись до отправки, различает «сохранённые ранее данные» и «неподтверждённые сервером изменения», после reconnect предлагает проверить данные и не повторяет действие автоматически.
- 401 очищает приватный кэш, оба токена (localStorage и Telegram CloudStorage через двойник), отменяет незавершённые запросы; после входа B данные A не видны.
- Регрессия AI: без согласия запрос к провайдеру не выполняется; контекст не содержит имени, заметок и `valueText`; статусы различают `not_configured`, `unverified`, `available`, `error`.

## Реальный браузер и production-mode

- `landing` в production-сборке открывается в Chrome с HTTP 200 и CSP; консольных/page-ошибок нет.
- Production dev-auth с валидным JSON возвращает `404 DEV_AUTH_DISABLED` (также см. `tests/security.spec.ts`).
- Приложение проверено в Chrome через Playwright при 360, 390, 768, 1440 px; горизонтальной прокрутки нет.
- Axe: все 17 обязательных экранов проверены на 360/390/768/1440 px в светлой теме и на 390 px в тёмной; нарушения по WCAG 2.0–2.2 A/AA отсутствуют. Отдельно проверены видимые целевые области (кнопки, ссылки-кнопки, навигация, поля, подписи чекбоксов) — не меньше 44×44 px.
- CSP в production разрешает только собственные скрипты и `https://telegram.org`, self-стили, self-connect.
- Реальный Telegram WebView и HTTPS-домен не проверялись; `initData` проверен тестами и протокольным двойником.
- Проверки выполнялись в локальном Chrome; Linux-прогон в GitHub Actions подтверждает сборку/тесты, но не заменяет реальные устройства и Telegram WebView.

## Performance smoke

Запуск: `BASE_URL=http://127.0.0.1:3200 npm run perf:smoke` на локальном production-mode сервере (rate limiting отключён только для замера). Последний замер относится к базовой версии до H2-UX-04 и не переоценивался после изменения размера бандла.

| Сценарий | Запросов / конкурентность | RPS | p50 | p95 | p99 | Ошибок |
|---|---:|---:|---:|---:|---:|---:|
| `/api/health` | 300 / 20 | 602.2 | 26.1 ms | 64.1 ms | 80.8 ms | 0 |
| `/api/catalog/exercises` | 200 / 10 | 240.4 | 38.7 ms | 55.8 ms | 64.0 ms | 0 |

Это smoke на одной машине; не нагрузочная аттестация, не проверка PostgreSQL/multi-instance и не гарантия SLO.

## Что не проверено

- Реальная внешняя Telegram Bot API/Mini App, токен, webhook, deep links, уведомления.
- Реальный AI-провайдер/модель; проверен только OpenAI-совместимый HTTP-протокол локальным двойником.
- Docker build/run (Docker daemon недоступен).
- Production HTTPS/reverse proxy, реальное резервное копирование вне хоста, APM.
- Независимый пентест, сравнение разных браузеров/устройств.
- Длительная 90-дневная программа на реальных пользователях и отдалённые эффекты.
