# H2-UX-04 — устранение замечаний и локальная UX-приёмка

**Статус:** локальная реализация завершена и автоматизированно проверена. **Повторное независимое ревью Веры ещё не проводилось.**

> **Обновление после ревью:** Вера провела повторное статическое ревью H2-UX-04 и выставила `CHANGES_REQUIRED` по новым пунктам H2-R01–H2-R13 ([H2-UX-04-REVIEW.md](vera/H2-UX-04-REVIEW.md)). Эти дефекты исправлены в H2-UX-05; актуальная матрица — в [H2-UX-05-ACCEPTANCE.md](H2-UX-05-ACCEPTANCE.md). Текст ниже сохранён как исторический срез H2-UX-04.

- Ветка: `feature/human2-platform`.
- Исходное ревью H2-UX-03: `e2da12d4e26fc29ddec4b64626a1cb531ea49c99`; полный текст сохранён в [H2-UX-03-REVIEW.md](vera/H2-UX-03-REVIEW.md).
- **Проверяемый SHA реализации H2-UX-04: `5fb389f4c60a`** (`fix(h2-ux-04): remediation of Vera review UX-01..UX-12`). Этот коммит содержит код, тесты, ESLint-конфигурацию, 17 скриншотов и обновлённую документацию. Доказательный коммит с этим файлом и обновлением STATE идёт следом; актуальный HEAD ветки указан в PR и в сообщении Вере.
- `main` не изменялся; merge не выполнялся; production не разворачивался.
- Production/staging-приёмка остаётся **NO-GO**: внешние Telegram/AI/HTTPS-среды не проверены. H2-UX-04 подтверждает исправление UX-замечаний в локальном контуре, а не production sign-off.

## 1. Матрица замечаний UX-01–UX-12

| ID | Серьёзность | Решение | Основные файлы и проверки | Локальный статус |
|---|---|---|---|---|
| UX-01 | BLOCKER | В обследование добавлены обязательный структурированный выбор ограничений и исключения практик. Генератор применяет ограничения до подбора: при `unclear_physical_safety`, `physical_restriction`, `acute_pain_or_illness` не назначаются физические практики; при `mental_crisis` — психологические; при `no_social_contact` — социальные; отдельно исключаются публичные выступления и практики с улицей/оборудованием. Добавлен предпросмотр первой недели и отказ от конкретных практик; исключения сохраняются в версии программы. | `src/shared/constraints.ts`, `src/server/services/program.ts`, `src/server/routes/onboarding.ts`, `src/web/pages/OnboardingPage.tsx`, `src/web/pages/ProgramPage.tsx`; `tests/ux-remediation.spec.ts`, E2E «предпросмотр не назначает ограниченное направление…» | Исправлено, локально проверено |
| UX-02 | BLOCKER | Согласие версионировано (`AI_CONSENT_VERSION`) и перечисляет фактические категории данных. Сервер передаёт минимизированный контекст: без имени/логина, свободных заметок, `valueText` и свободного текста ограничений; история диалога — до 6 реплик. UI показывает точный перечень, отдельно различает локальный адрес и внешнего провайдера. Тест без согласия подтверждает отсутствие вызова провайдера; тест с согласием проверяет отсутствие приватной заметки в исходящем JSON. | `src/shared/legal.ts`, `src/server/services/ai.ts`, `src/server/services/users.ts`, `src/server/routes/ai.ts`, `src/server/routes/me.ts`, `src/web/pages/AiPage.tsx`, `src/web/pages/SettingsPage.tsx`, `src/web/pages/PrivacyPage.tsx`, `src/web/pages/OnboardingPage.tsx`; `tests/integrations.spec.ts` | Исправлено, локально проверено |
| UX-03 | HIGH | Самооценка может быть `null`: UI начинает с «Нет оценки», слайдер появляется только после явного «Оценить»; можно пропустить оценивание. Сервер не создаёт измерение и не подставляет 5. Аналитика показывает «Нет измерения» и не считает динамику без двух точек. | `src/server/routes/onboarding.ts`, `src/web/pages/OnboardingPage.tsx`, `src/web/pages/AnalyticsPage.tsx`, `src/web/pages/DashboardPage.tsx`, `src/web/pages/DirectionsPage.tsx`, `src/web/pages/DirectionPage.tsx`, `src/web/pages/ProfilePage.tsx`; `tests/ux-remediation.spec.ts` | Исправлено, локально проверено |
| UX-04 | HIGH | При 401 и выходе отменяются активные запросы, очищается React Query кэш, удаляются localStorage-token, Telegram CloudStorage-token и тема прошлого пользователя. Запись в CloudStorage поставлена в очередь, чтобы ранний `removeItem` не удалил токен нового входа. E2E с двойником CloudStorage: невалидная сессия A → 401 → оба токена пусты → вход B → цели A не отображаются. Фактическая утечка в исходном ревью не была воспроизведена; устранён риск по коду. | `src/web/lib/api.ts`, `src/web/lib/auth.tsx`, `src/web/lib/telegram.ts`, `src/web/components/AppShell.tsx`, `src/web/pages/SettingsPage.tsx`; `tests/e2e/acceptance.spec.ts` | Исправлено, локально проверено |
| UX-05 | HIGH | Модальные окна рендерятся порталом: фокус переводится внутрь, Tab/Shift+Tab удерживается, Escape закрывает, фокус возвращается на инициатор, фону выставляются `inert` и `aria-hidden`, которые восстанавливаются. Индикаторы прогресса имеют доступные имена и ARIA-значения. | `src/web/components/ui.tsx`, `src/web/pages/DashboardPage.tsx`, `src/web/pages/AnalyticsPage.tsx`, `src/web/pages/DirectionPage.tsx`; E2E «модальное окно удерживает…» | Исправлено, локально проверено |
| UX-06 | HIGH | Ссылка в настройках ведёт на существующий `/privacy`; Playwright проверяет переход и заголовок политики. | `src/web/pages/SettingsPage.tsx`; E2E «модальное окно…; ссылка на политику исправлена» | Исправлено, локально проверено |
| UX-07 | HIGH | Новый `acceptance.spec.ts` проверяет все 17 обязательных экранов на 360/390/768/1440 px, тёмную тему на 390 px, axe с тегами `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, отсутствие горизонтальной прокрутки, целевые области ≥44 px. Отдельно проверены keyboard-focus модального окна, `/privacy`, черновик onboarding, offline/reconnect, 401 и смена A→B. Старый visual-тест сохранён. | `tests/e2e/acceptance.spec.ts`, `tests/e2e/visual.spec.ts`, `src/web/styles.css`; 17 скриншотов ниже | Исправлено, локально проверено |
| UX-08 | MEDIUM | Видимые кнопки, ссылки-кнопки, chip-элементы, сегментированные контролы, навигация, поля и подписи чекбоксов имеют цель не меньше 44×44 px. Календарные дни переведены на 44 px; добавлена проверка в каждом экране acceptance-матрицы. | `src/web/styles.css`, `src/web/pages/CalendarPage.tsx`, `src/web/components/AppShell.tsx`; `tests/e2e/acceptance.spec.ts` | Исправлено, локально проверено |
| UX-09 | MEDIUM | Шаг и значения незавершённого обследования сохраняются в localStorage по пользователю и восстанавливаются после reload. После успешного создания программы черновик удаляется. Текст о локальном хранении добавлен в интерфейс и политику. | `src/web/pages/OnboardingPage.tsx`, `src/web/pages/PrivacyPage.tsx`; E2E «незавершённое обследование восстанавливает шаг…» | Исправлено, локально проверено |
| UX-10 | MEDIUM | Добавлен явный сетевой статус: offline/reconnect, сохранённые ранее данные, неподтверждённые сервером изменения. Запись при offline блокируется до отправки; после сетевого сбоя показывается «не подтверждено сервером действий: N», автоматического повтора нет — предлагается проверить данные, чтобы не создать дубль. Health-check восстанавливает статус; E2E проверяет оба сценария. | `src/web/lib/network.ts`, `src/web/lib/api.ts`, `src/web/components/AppShell.tsx`, `src/web/styles.css`; E2E «offline блокирует запись…» | Исправлено, локально проверено |
| UX-11 | MEDIUM | В статистике добавлен `evaluated`: в знаменатель соблюдения входят только задания с известным итогом (выполненные/частичные/пропущенные и просроченные scheduled); будущие и запланированные на сегодня не считаются невыполнением. При `evaluated = 0` интерфейс показывает «Нет данных», а не 0%; фактические пропуски дают честный 0%. | `src/server/services/analytics.ts`, `src/server/services/ai.ts`, `src/server/services/notifications.ts`, `src/web/lib/types.ts`, `src/web/pages/DashboardPage.tsx`, `src/web/pages/AnalyticsPage.tsx`, `src/web/pages/DirectionsPage.tsx`, `src/web/pages/DirectionPage.tsx`, `src/web/pages/HistoryPage.tsx`, `src/web/pages/ProgramPage.tsx`; `tests/ux-remediation.spec.ts` | Исправлено, локально проверено |
| UX-12 | LOW | Статус AI разделён на «не настроен», «настроен, соединение не проверено», «доступен», «ошибка соединения». `/api/ai/status` возвращает `connection.state`; `/api/ai/check` проверяет `/models` или `/api/tags` без пользовательского контекста; чат обновляет состояние. Dashboard не называет настроенного провайдера подключённым. | `src/server/services/ai.ts`, `src/server/routes/ai.ts`, `src/web/pages/AiPage.tsx`, `src/web/pages/DashboardPage.tsx`; `tests/integrations.spec.ts` | Исправлено, локально проверено |

## 2. Дополнительные UX-наблюдения Веры

- **Иерархия главной:** блок «Сегодня» поднят сразу под заголовок и приветствие, выше KPI и второстепенной статистики. Мобильная главная стала компактнее за счёт уменьшенных отступов и сгруппированных KPI; полный экран — в скриншоте `04-dashboard-390.png`.
- **Ограничения и безопасный отказ:** отмеченные ограничения не являются медицинским выводом; при неясном допуске или ограничении автоматическое назначение затронутых практик приостанавливается и явно объясняется в предпросмотре и на странице программы. Свободный текст ограничений не интерпретируется автоматически; для автоматического выбора пользователь заполняет структурированные поля.
- **AI-согласие:** текст больше не называет контекст полностью обезличенным. Локальный Ollama на локальном адресе и внешний провайдер различаются; перечень категорий един для onboarding, AI-экрана, настроек и политики.
- **ESLint:** добавлены ESLint 10, `typescript-eslint` 8.79.0, React Hooks rules; `npm run lint` проходит с 0 ошибок и 0 предупреждений. TypeScript закреплён на `6.0.3`, поскольку поддерживаемый `typescript-eslint` peer range — `<6.1.0`; typecheck/build на 6.0.3 проходят. CI workflow дополнен шагом ESLint.

## 3. Исправленные файлы (основные)

- **Безопасность программы и данные:** `platform/src/shared/constraints.ts`, `src/server/services/program.ts`, `src/server/routes/onboarding.ts`, `src/server/routes/program.ts`, `src/server/services/analytics.ts`, `src/server/services/notifications.ts`.
- **AI:** `src/shared/legal.ts`, `src/server/services/ai.ts`, `src/server/services/users.ts`, `src/server/routes/ai.ts`, `src/server/routes/me.ts`.
- **Клиентская сессия и сеть:** `src/web/lib/api.ts`, `src/web/lib/auth.tsx`, `src/web/lib/telegram.ts`, `src/web/lib/network.ts`, `src/web/components/AppShell.tsx`.
- **Доступность и экраны:** `src/web/components/ui.tsx`, `src/web/pages/OnboardingPage.tsx`, `AiPage.tsx`, `AnalyticsPage.tsx`, `DashboardPage.tsx`, `DirectionsPage.tsx`, `DirectionPage.tsx`, `HistoryPage.tsx`, `ProgramPage.tsx`, `ProfilePage.tsx`, `SettingsPage.tsx`, `PrivacyPage.tsx`, `CalendarPage.tsx`, `ChallengesPage.tsx`, `ExercisesPage.tsx`, `ExercisesPage`-фильтры, `src/web/styles.css`.
- **Инструменты:** `platform/package.json`, `package-lock.json`, `eslint.config.js`, `.github/workflows/human2-ci.yml`.
- **Документы:** `platform/README.md`, `platform/STATE.md`, `docs/ACCEPTANCE.md`, `docs/API_CONTRACT.md`, `docs/TESTING.md`, `docs/SECURITY.md`, `docs/vera/H2-UX-03-REVIEW.md`, этот файл.
- **Тесты:** `tests/ux-remediation.spec.ts`, `tests/e2e/acceptance.spec.ts`, `tests/integrations.spec.ts`, `tests/api.smoke.test.ts`, `tests/security.spec.ts`, `tests/e2e/helpers.ts` (обновлены подписи и ограничения; число проверок выросло).

## 4. Автоматизированные регрессионные проверки

- `npm run typecheck` — PASS, TypeScript 6.0.3.
- `npm run lint` — PASS, 0 ошибок, 0 предупреждений.
- `npm test` — **22/22**: API 7, security 6, integrations 5, UX remediation 3, backup 1.
- `npm run build` — PASS; единственное замечание Vite — размер JS-бандла (~991 kB до gzip), не ошибка сборки.
- `npx playwright test` — **11/11**, 5.3 минуты:
  - 7 acceptance H2-UX-04 (ширины/темы/axe/цели, preview/exclusions, модальный фокус и `/privacy`, черновик onboarding, offline/reconnect, 401 A→B);
  - 2 полных E2E пользовательских цикла;
  - 2 visual/a11y.
- `npm ci --no-audit --no-fund` — успешно на чистом `node_modules`.
- `npm audit --omit=dev` — 0 уязвимостей.
- `npm run db:backup` / `tests/backup.spec.ts` — `VACUUM INTO`, `PRAGMA integrity_check=ok`.
- Performance smoke из предыдущего среза (health 602.2 RPS p95 64.1 ms, каталог 240.4 RPS p95 55.8 ms) не переоценивался после изменения размера бандла и остаётся smoke, не ёмкостной аттестацией.
- После пуша в CI проверяется тот же набор (typecheck, ESLint, Vitest, build, Playwright Chromium); итоговый статус CI указывается в PR #1.

## 5. Скриншоты всех 17 обязательных экранов на мобильной ширине 390 px

Светлая тема, полные страницы; файлы в `docs/screenshots/h2-ux-04/`.

1. [Старт](screenshots/h2-ux-04/01-landing-390.png)
2. [Регистрация](screenshots/h2-ux-04/02-login-390.png)
3. [Первичное обследование](screenshots/h2-ux-04/03-onboarding-390.png)
4. [Главная](screenshots/h2-ux-04/04-dashboard-390.png)
5. [Направления](screenshots/h2-ux-04/05-directions-390.png)
6. [Каталог упражнений](screenshots/h2-ux-04/06-exercises-390.png)
7. [Карточка упражнения](screenshots/h2-ux-04/07-exercise-390.png)
8. [Карточка задания](screenshots/h2-ux-04/08-task-390.png)
9. [Испытания](screenshots/h2-ux-04/09-challenges-390.png)
10. [Календарь](screenshots/h2-ux-04/10-calendar-390.png)
11. [История](screenshots/h2-ux-04/11-history-390.png)
12. [Аналитика](screenshots/h2-ux-04/12-analytics-390.png)
13. [Цели](screenshots/h2-ux-04/13-goals-390.png)
14. [Персональная программа](screenshots/h2-ux-04/14-program-390.png)
15. [AI-помощник](screenshots/h2-ux-04/15-ai-390.png)
16. [Профиль](screenshots/h2-ux-04/16-profile-390.png)
17. [Настройки](screenshots/h2-ux-04/17-settings-390.png)

Тёмная тема на 390 px проверена тем же acceptance-тестом по всем 17 экранам; нарушения axe и горизонтальная прокрутка отсутствуют. Отдельные скриншоты тёмной темы не добавлялись в репозиторий, чтобы не удваивать бинарный объём; они воспроизводятся командой `npx playwright test tests/e2e/acceptance.spec.ts --grep "тёмной теме"`.

## 6. Оставшиеся ограничения

- Повторное независимое ревью Веры нового SHA **не выполнено** на момент составления файла; этот файл не заменяет её verdict. Merge в `main` — HOLD, production — NO-GO.
- Реальный Telegram (токен, webhook, HTTPS Mini App, уведомления), реальный AI-провайдер/модель, staging, Docker и независимый пентест **не проверены**; см. `docs/ACCEPTANCE.md`.
- Структурированные ограничения выбираются при первичном обследовании и сохраняются в профиле. Отдельной формы редактирования ограничений после onboarding в этом объёме нет; практики можно исключать в предварительном плане. Это осознанно вынесено в остаточные ограничения, а не выдаётся за реализованное.
- Согласие AI — это передача персонального контекста, а не полное обезличивание. Пользователь видит перечень до включения; для старой версии согласия требуется повторное подтверждение.
- Черновик onboarding до завершения хранится в localStorage браузера (может содержать введённые ограничения/цели) и удаляется после создания программы; это отражено в интерфейсе и политике.
- Проверки выполнены в локальном Chrome; Linux-прогон в CI подтверждает сборку и Chromium-тесты, но не заменяет реальные устройства/Telegram WebView.
- Performance smoke и отсутствие длительного 90-дневного наблюдения остаются ограничениями доказательной базы.

## 7. Передача Вере

Новый SHA реализации для ревью: **`5fb389f4c60a`** (ветка `feature/human2-platform`, PR #1). Прошу повторить независимое ревью H2-UX-04 с учётом матрицы выше, не меняя `main`, не выполняя merge и не разворачивая production.
