# H2-UX-06 — согласованность состояния, сессии и регрессий

**Статус:** локальная реализация H2-UX-06 завершена и автоматизированно проверена. **Повторное независимое ревью Веры ещё не проводилось.**

> **Обновление после ревью:** Вера провела повторное статическое ревью H2-UX-06 (HEAD `4af6eb7`) и выставила `CHANGES_REQUIRED` по новым пунктам H2-R24–H2-R30 ([H2-UX-06-REVIEW.md](vera/H2-UX-06-REVIEW.md)). Эти дефекты исправлены в H2-UX-07; актуальная матрица — в [H2-UX-07-ACCEPTANCE.md](H2-UX-07-ACCEPTANCE.md). Текст ниже сохранён как исторический срез H2-UX-06.

- Ветка: `feature/human2-platform`, PR #1: https://github.com/ybatkovsky-jpg/Human-Development/pull/1
- Проверенное Верой ревью H2-UX-05: HEAD `9f65a1195ff46513ecd33e40dfe77df12a1c48de`; полный текст сохранён в [H2-UX-05-REVIEW.md](vera/H2-UX-05-REVIEW.md). Вердикт: `CHANGES_REQUIRED` по H2-R14–H2-R23.
- **Проверяемый SHA реализации H2-UX-06: `11dc3871c717`** (`fix(h2-ux-06): remediate state-consistency, session and adaptation findings`). Коммит содержит код, миграцию `002_session_version.sql`, тесты, обновлённые скриншоты и документацию.
- `main` не изменялся; merge не выполнялся; production не разворачивался. Production/staging остаётся **NO-GO**, merge — **HOLD**.

## 1. Матрица H2-R14–H2-R23

| ID | Серьёзность | Что исправлено | Файлы и проверки | Локальный статус |
|---|---|---|---|---|
| H2-R14 | HIGH | Пересмотр ограничений сохраняет бюджет последней запланированной версии программы (включая принятую ранее адаптацию), а не `profile.daily_minutes`. Увеличение бюджета возможно только отдельным подтверждаемым действием адаптации. В настройках и модальном подтверждении показаны текущий и предлагаемый бюджет. | `src/server/services/program.ts` (`replanProgramWithConstraints`), `src/web/pages/SettingsPage.tsx`; `tests/h2-ux-06.spec.ts` R14: 60 → принятая адаптация 50 → replan сохраняет 50 при лимите профиля 60; E2E проверяет текст «сейчас 30; после пересмотра — 30» | Исправлено, локально проверено |
| H2-R15 | HIGH | Повтор ранее выполненного каталожного задания проверяет текущие `limitations` и `excludedExerciseIds` через `limitationExclusionReason`; при запрете — 409 `LIMITATION_BLOCKS_TASK`. Исходный результат и completed-история не изменяются. | `src/server/routes/tasks.ts`; `tests/h2-ux-06.spec.ts` R15: complete физической практики → replan `physical_restriction` → repeat 409, карточка остаётся completed | Исправлено, локально проверено |
| H2-R16 | HIGH | Рекомендация привязана к версии программы (`programVersionId`/`programVersion` в `action_json` и объяснении). При принятии условия пересчитываются на текущих данных; несовпадение версии, типа или бюджета → статус `expired` и 409 `RECOMMENDATION_STALE`. Изменение ограничений аннулирует все pending-рекомендации; новое тревожное измерение (X04, усталость ≥7, сон <6 ч, качество сна ≤4) аннулирует pending, любое новое измерение — pending-увеличения. UI инвалидирует карточку при ошибке. | `src/server/services/adaptation.ts`, `src/server/routes/measurements.ts`, `src/server/routes/tasks.ts`, `src/server/services/program.ts`, `src/web/pages/DashboardPage.tsx`; `tests/h2-ux-06.spec.ts` R16 (recompute при принятии после X04/усталости; немедленное аннулирование при новом измерении); `tests/ux-remediation.spec.ts` (replan аннулирует pending) | Исправлено, локально проверено |
| H2-R17 | HIGH | Технические правила для всех 39 метрик: диапазоны числовых шкал, текстовые метрики не принимают число, числовые требуют число. Будущие даты (по местному дню) и timestamp позже now+5 мин → 400 `FUTURE_MEASUREMENT`; точные дубли (`metric + measured_at + value/value_text`) → 409 `DUPLICATE_MEASUREMENT`. Адаптация считает отдельные местные дни (не строки), берёт последнее значение дня, игнорирует будущие и вне диапазона значения, требует не менее трёх отдельных дней по каждому из трёх показателей для увеличения и учитывает любой неблагоприятный день/последние неблагоприятные значения (не только среднее). | `src/shared/measurement-rules.ts`, `src/server/routes/measurements.ts`, `src/server/services/adaptation.ts`; `tests/h2-ux-06.spec.ts` R17 (API: диапазон/текст/будущее/дубль; сервис: один и тот же день + будущие не считаются; неблагоприятный день при нормальных средних → recovery); `tests/integrations.spec.ts` (три отдельных дня → increase, объяснение с `observationCounts` = 3 дня) | Исправлено, локально проверено |
| H2-R18 | HIGH | Черновик обследования хранит `aiConsentRecipient` и `aiConsentVersion`. Сервер при `aiProcessingAllowed: true` требует совпадения с текущим `aiRecipientKey(config)` и `AI_CONSENT_VERSION`, иначе 400 `AI_CONSENT_RECIPIENT_CHANGED`. UI при смене получателя сбрасывает отметку и показывает предупреждение; при повторном включении сохраняет новый recipient key. В onboarding, настройках и AI-помощнике показывается фактический `endpointHost` получателя. В настройках полный перечень AI-данных расположен до переключателя согласия. | `src/shared/ai-consent.ts`, `src/server/routes/onboarding.ts`, `src/server/services/ai.ts` (`recipientKey`, `endpointHost`), `src/web/pages/OnboardingPage.tsx`, `src/web/pages/SettingsPage.tsx`, `src/web/pages/AiPage.tsx`; `tests/h2-ux-06.spec.ts` R18 (helper + API: чужой recipient, старая версия, отсутствие пары → 400; корректная пара → 201); E2E «черновик AI-согласия не переносится на другого получателя»: A→B через перехват `/api/ai/status`, сброс и повторное согласие | Исправлено, локально проверено |
| H2-R19 | HIGH | Миграция `002_session_version.sql` добавляет `users.session_version`; JWT содержит `ses` и `tg`. `POST /api/auth/logout` инкрементирует версию, все прежние токены получают 401 `SESSION_REVOKED`. Telegram-сессии на каждом защищённом запросе требуют `X-Telegram-Init-Data` того же пользователя (401 `TELEGRAM_IDENTITY_REQUIRED` / `TELEGRAM_IDENTITY_MISMATCH`). Клиент шлёт initData в каждом `api()`; `logout()` сначала вызывает серверный отзыв, затем очищает локальное состояние. `writeTelegramCloudToken` возвращает `boolean`: ошибка/таймаут/отсутствие callback → `false`; при неудачной очистке ставится `hd2_cloud_cleanup_pending`, и после перезагрузки CloudStorage-токен не восстанавливается. | `migrations/002_session_version.sql`, `src/server/auth.ts`, `src/server/auth-hook.ts`, `src/server/routes/auth.ts`, `src/server/routes/me.ts`, `src/server/app.ts`, `src/web/lib/api.ts`, `src/web/lib/auth.tsx`, `src/web/lib/telegram.ts`; `tests/h2-ux-06.spec.ts` R19 (logout/старый токен 401; Telegram binding); `tests/web-telegram.spec.ts` (boolean-результаты); E2E «выход отзывает серверную сессию; ошибка очистки CloudStorage не восстанавливает старый доступ» + существующий E2E identity mismatch | Исправлено, локально проверено |
| H2-R20 | MEDIUM | `replanProgramWithConstraints` выполняет сохранение ограничений, отмену затронутых scheduled-задач, аннулирование pending-рекомендаций, генерацию версии и создание экземпляров в одной транзакции. `generateProgram` разделён на транзакционную обёртку и `generateProgramWithinTransaction`; принятие рекомендации также атомарно. | `src/server/services/program.ts`, `src/server/services/adaptation.ts`; `tests/h2-ux-06.spec.ts` R20: SQLite trigger на `INSERT INTO program_versions` → replan бросает ошибку, ограничения/версии/статусы задач/рекомендации остаются прежними; после снятия trigger replan успешен | Исправлено, локально проверено |
| H2-R21 | MEDIUM | Генерация учитывает фактические даты: 13 недель, последняя — 6 дней; день 91 не создаётся. `ProgramPage` ограничивает неделю `endDate`, показывает корректный диапазон и «шесть последовательных дней» для последней недели. | `src/server/services/program.ts`, `src/web/pages/ProgramPage.tsx`; `tests/h2-ux-06.spec.ts` R21: 12×7 + 6 = 90, weekdays последней недели соответствуют датам, max due_date = день 90, на день 91 экземпляров нет | Исправлено, локально проверено |
| H2-R22 | MEDIUM | `GET /api/program` принимает `?date=`; `program.version`/`effectiveFrom`/`budgetMinutes`/`limitations`/`blockedDirections` относятся к версии, действующей на дату просмотра (`viewDate`), а будущая версия возвращается отдельно в `pendingVersion`. Сегодняшний экран программы показывает действующую версию и отдельный callout о вступающей в силу. `/api/dashboard` и AI-контекст используют действующую на сегодня версию. | `src/server/routes/program.ts`, `src/server/routes/insights.ts`, `src/server/services/ai.ts`, `src/web/lib/types.ts`, `src/web/pages/ProgramPage.tsx`; `tests/h2-ux-06.spec.ts` R22 (`?date=tomorrow`); E2E replan: `version 1` + `pendingVersion 2`, будущая версия с blockedDirections, UI показывает pending callout | Исправлено, локально проверено |
| H2-R23 | MEDIUM | В настройках полный перечень AI-данных расположен до переключателя согласия. | `src/web/pages/SettingsPage.tsx`; E2E модального окна проверяет, что `y` списка меньше `y` переключателя | Исправлено, локально проверено |

## 2. LOW-замечания

| Замечание | Что сделано | Проверка |
|---|---|---|
| Настройки: уточнить текущий и предлагаемый бюджет при replan | В разделе ограничений и в модальном подтверждении указаны текущий бюджет программы, лимит профиля и предлагаемый бюджет; явно сказано, что увеличения не будет | E2E replan: «Бюджет: сейчас 30 минут; после пересмотра — 30 минут» |
| Onboarding 390 px: кнопка «Удалить черновик» сужает вводный текст | Кнопка перенесена под вводный абзац, вне `between`-контейнера; абзац занимает полную ширину | E2E 17 экранов × ширины + onboarding-состояния без overflow; скриншот `03-onboarding-390.png` перегенерирован |
| Toast частично перекрывает выбор бюджета | `.toast { pointer-events: none; }` — визуальное перекрытие остаётся, но клики проходят к элементам под ним | CSS + прогон E2E onboarding/бюджета |
| AI-помощник: технические env-переменные в пользовательском сообщении | Текст заменён на «администратору нужно настроить AI-провайдера в серверном окружении; порядок — в документации по развёртыванию»; имена переменных остались в `.env.example`/документации | grep по `src/web` не находит `AI_PROVIDER`/`AI_BASE_URL`/`AI_MODEL` в пользовательских сообщениях |

## 3. Обязательные регрессионные сценарии Веры

| Сценарий | Где закрыт | Результат |
|---|---|---|
| Снижение нагрузки → изменение ограничений → бюджет не увеличивается | `tests/h2-ux-06.spec.ts` R14 | PASS |
| Выполненное упражнение → новое ограничение → повтор заблокирован | `tests/h2-ux-06.spec.ts` R15 (API, 409 `LIMITATION_BLOCKS_TASK`, история completed сохранена) | PASS |
| Рекомендация увеличения → нежелательное событие → старая рекомендация отклонена | `tests/h2-ux-06.spec.ts` R16: X04/усталость → `RECOMMENDATION_STALE` + `expired`; немедленное аннулирование pending при новом измерении | PASS |
| Дубли, будущие даты и недопустимые значения измерений | `tests/h2-ux-06.spec.ts` R17 (API + сервис: отдельные дни, игнор будущих/вне диапазона) | PASS |
| Черновик с согласием A → смена AI-провайдера B → требуется новое согласие | `tests/h2-ux-06.spec.ts` R18 (helper + API 400 `AI_CONSENT_RECIPIENT_CHANGED`) и E2E смены A→B | PASS |
| Ошибка CloudStorage при logout → перезагрузка → старая сессия не восстанавливается | `tests/h2-ux-06.spec.ts` R19 (logout → 401 `SESSION_REVOKED`), `tests/web-telegram.spec.ts` (boolean), E2E с ошибкой `removeItem` и перезагрузкой | PASS |
| Ошибка генерации программы → отсутствие частично сохранённого состояния | `tests/h2-ux-06.spec.ts` R20 (SQLite trigger → rollback) | PASS |
| 90-й и 91-й дни программы | `tests/h2-ux-06.spec.ts` R21 (13 недель, 6 дней в последней, day 91 нет) | PASS |
| Переключение действующей и будущей версии в календаре и программе | `tests/h2-ux-06.spec.ts` R22 (`?date`), E2E replan/ProgramPage; `ensureTaskInstances` и календарь используют версию, действующую на дату | PASS |

## 4. Архитектурные изменения

1. **Сессии.** `users.session_version` — единый счётчик отзыва для всех JWT пользователя. Токен несёт `ses` и `tg`; `auth-hook` сверяет версию и (для Telegram-сессий) проверяет `X-Telegram-Init-Data` с `maxAge` 30 дней и совпадение Telegram user id. Клиент передаёт initData в каждом запросе, включая запросы после восстановления токена из CloudStorage — проверка выполняется сервером до выдачи данных.
2. **AI-согласие черновика.** Логическое согласие больше не является переносимым: сохранённый выбор действителен только для конкретного recipient key и версии условий. Смена provider/base URL/model на сервере или в UI делает старую отметку недействительной. Сервер отклоняет несовпадение независимо от клиента.
3. **Адаптация.** Детерминированное `evaluateAdaptationSuggestion` — единый источник для создания предложения и его принятия. Наблюдения группируются по местным дням, применяются диапазоны и окно 7 дней; неблагоприятные дни/последние значения учитываются отдельно от средних; при недостатке дней или противоречивых/тревожных данных увеличение не предлагается. Рекомендация хранит версию программы; принятие пересчитывает условия и при расхождении переводит её в `expired`.
4. **Атомарность.** Replan и принятие адаптации выполняют все изменения состояния в одной транзакции SQLite; ошибка генерации откатывает ограничения, задачи, версии, рекомендации и уведомления.
5. **Календарь/программа.** API разделяет действующую на дату версию и `pendingVersion`; программа содержит 12 полных недель и 6-дневную заключительную неделю. Генерация и `ensureTaskInstances` учитывают фактические даты, поэтому 91-й день не появляется.
6. **Измерения.** Валидация вынесена в `src/shared/measurement-rules.ts`: диапазоны для 33 числовых шкал, 6 текстовых метрик (I07, M03–M05, X03, X04) не принимают число. Будущие даты проверяются по локальному дню профиля; дубли — по метрике, моменту и значению.

## 5. Проверка

Окружение: Node 24, TypeScript 6.0.3, ESLint 10 + typescript-eslint 8, Vitest 5.1.2, Playwright 1.66.1, установленный Chrome; Windows 11, Asia/Vladivostok.

- `npm run typecheck` — PASS (server + web).
- `npm run lint` — PASS, 0 ошибок/предупреждений.
- `npm test` — **46/46** в 8 файлах: API 7, security 6, integrations 7, UX remediation 6, h2-ux-06 14, api-client 3, web-telegram 2, backup 1.
- `npm run test:e2e` — **16/16**: 12 acceptance (H2-UX-04/05/06), 2 full-cycle, 2 visual/a11y; длительность 5.8 минуты. Включает все 17 экранов × 360/390/768/1440, тёмную тему 390, axe WCAG 2.0–2.2 A/AA, onboarding-состояния, replan/current-pending, AI-черновик A→B, выход с ошибкой CloudStorage.
- Production build (`npm run build`) — PASS; Vite предупреждает о размере JS-бандла (~1 007 kB до gzip) — ограничение производительности, не ошибка сборки.
- `npm audit --omit=dev` — см. журнал выполнения; package.json/package-lock в H2-UX-06 не изменялись (значения зависимостей те же, что после H2-UX-05: 0 уязвимостей).
- `npm run db:backup` — тест `tests/backup.spec.ts` проходит (VACUUM INTO + integrity_check=ok).
- 17 скриншотов 390 px в `docs/screenshots/h2-ux-04/` перегенерированы финальным E2E-прогоном.

## 6. Остаточные ограничения

- Реальный Telegram (бот, WebView, HTTPS), реальный AI-провайдер/модель, Docker и production HTTPS/reverse proxy **не проверялись**; независимый пентест не проводился. Это локальная автоматизированная проверка, а не staging/production-приёмка.
- `X-Telegram-Init-Data` проверяется с окном свежести 30 дней (срок JWT). Украденный вместе с действующим initData токен остаётся действительным до выхода/истечения; серверный отзыв закрывает сценарий после logout.
- Серверный отзыв инкрементирует общую `session_version` пользователя: выход завершает все его сессии (в том числе на других устройствах). Это осознанное усиление безопасности; отдельные устройства не различаются.
- Пороговые значения адаптации и диапазоны метрик — технические правила качества данных, а не медицинские нормы.
- Ревью Веры статическое и не заменяет независимый запуск приложения; повторное ревью нового HEAD ожидается.

## 7. Передача Вере

Новый SHA реализации для повторного ревью: **`11dc3871c717`** в ветке `feature/human2-platform`, PR #1. Прошу проверить закрытие H2-R14–H2-R23 и LOW-замечаний по коду, тестам, миграции и скриншотам и выдать явный `ACCEPTED` или `CHANGES_REQUIRED`. `main` не изменять, merge не выполнять, production не разворачивать. Пожалуйста, разграничь проверенное по коду/тестам и то, что требует реального запуска приложения.
