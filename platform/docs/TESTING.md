# Тестирование HUMAN DEVELOPMENT 2.0

## Команды

```powershell
cd platform
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run perf:smoke
```

Для локального E2E используется установленный Chrome. В CI — Chromium Playwright (`PLAYWRIGHT_CHANNEL=bundled`); установка выполняется workflow `.github/workflows/human2-ci.yml`.

## Уровни и результаты

| Уровень | Где | Проверяет |
|---|---|---|
| Unit/service | `tests/integrations.spec.ts` (scheduler, adaptation), `tests/backup.spec.ts` | Идемпотентность, бюджет/версии, бэкап, integrity |
| API/integration | `tests/api.smoke.test.ts` | Полный API-цикл после регистрации: обследование, программа, задания, измерения, аналитика, испытания, экспорт, удаление |
| Security | `tests/security.spec.ts` | Изоляция пользователей, initData/HMAC, production dev-auth, webhook secret, отсутствие секретов, SQL-параметры |
| Protocol (Telegram/AI) | `tests/integrations.spec.ts` | Локальный HTTP-двойник Telegram API/OpenAI-совместимого API; не равно реальному внешнему сервису |
| E2E | `tests/e2e/full-cycle.spec.ts` | Реальный браузер: регистрация → обследование → программа → задание → результат → замер → цель → испытание → все 17 экранов → экспорт → удаление; пропуск/повтор/custom task |
| Visual/layout | `tests/e2e/visual.spec.ts` | Ширины 360/390/768/1440, отсутствие горизонтальной прокрутки, светлая/тёмная темы |
| Accessibility | `tests/e2e/visual.spec.ts` | `@axe-core/playwright`, теги WCAG 2 A/AA, критические/серьёзные нарушения |
| Performance smoke | `scripts/perf-smoke.ts` | Простой HTTP smoke публичных маршрутов; не сертификация мощности |
| Backup | `tests/backup.spec.ts` | Согласованная копия SQLite и прохождение `PRAGMA integrity_check` |
| Regression | `npm test` + `npm run test:e2e` после изменений | Полный набор |

Фактический прогон перед подготовкой отчёта:

- Vitest: **19 тестов пройдено** (API 7, security 6, integrations 5, backup 1).
- Playwright: **4 теста пройдено** (2 полных E2E-сценария, 2 visual/a11y).
- Typecheck: сервер и web без ошибок.
- Production build: успешно; Vite предупреждает о размере JS-бандла (~963 kB до gzip) — это ограничение производительности, не ошибка сборки.

## Сквозной сценарий

1. Регистрация (dev-вход в test-контуре; production dev-вход отключён).
2. Первичное обследование: 60 минут, цель, приоритеты, самооценка, ограничения, интересы, согласия.
3. Создание версии программы и 14 дней заданий.
4. Выполнение задания, сохранение результата.
5. Замер сна X03; проверка средней величины на аналитике.
6. Цель: создание и отображение.
7. Испытание: старт, самопроверка критериев, рефлексия, завершение.
8. Проверка всех 17 экранов.
9. Явное отсутствие AI-провайдера в окружении.
10. Экспорт JSON (download filename проверен).
11. Удаление аккаунта; после удаления `/app` отправляет на `/login`.

Второй E2E: пропуск задания, повтор, создание разового задания через календарь, добавление упражнения INT-001 как задания.

## Реальный браузер и production-mode

- `landing` в production-сборке открывается в Chrome с HTTP 200 и CSP; консольных/page-ошибок нет.
- Production dev-auth с валидным JSON возвращает `404 DEV_AUTH_DISABLED` (также см. `tests/security.spec.ts`).
- Приложение проверено в Chrome через Playwright при 360, 390, 768, 1440 px; горизонтальной прокрутки нет.
- Axe: критические/серьёзные нарушения WCAG 2 A/AA на стартовой и главной отсутствуют.
- CSP в production разрешает только собственные скрипты и `https://telegram.org`, self-стили, self-connect.
- Реальный Telegram WebView и HTTPS-домен не проверялись; `initData` проверен тестами и протокольным двойником.

## Performance smoke

Запуск: `BASE_URL=http://127.0.0.1:3200 npm run perf:smoke` на локальном production-mode сервере (rate limiting отключён только для замера).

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
