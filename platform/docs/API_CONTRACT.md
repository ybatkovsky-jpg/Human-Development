# API-контракт HUMAN DEVELOPMENT 2.0

База: `/api`. Формат: JSON. Аутентификация защищённых маршрутов — `Authorization: Bearer <JWT>`. Ошибка:

```json
{ "error": { "code": "CODE", "message": "Понятное сообщение", "details": [] } }
```

JWT подписывается HS256, срок 30 дней. В токене обязательны `ses` (целое неотрицательное число — версия серверной сессии) и `tg` (`null` или безопасное целое — Telegram user id). Токены без этих claims (выданные до H2-UX-06) отклоняются как 401 `INVALID_SESSION`; после обновления требуется повторный вход. Выход инкрементирует `users.session_version`, поэтому все ранее выданные токены получают 401 `SESSION_REVOKED`. Для Telegram-связанной учётной записи каждый защищённый запрос требует заголовок `X-Telegram-Init-Data` с валидным `initData` того же пользователя независимо от claims токена (иначе 401 `TELEGRAM_IDENTITY_REQUIRED` / `TELEGRAM_IDENTITY_MISMATCH`). Публичные данные каталога не содержат персональных записей. Все пользовательские запросы фильтруются по `user_id`; обращение к чужому объекту даёт 404.

## Публичные маршруты

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/health` | Статус, версия, счётчики каталога |
| GET | `/api/config` | Публичная конфигурация UI без секретов |
| POST | `/api/auth/telegram` | Проверка `initData`, создание/вход пользователя; поля `initData`, `acceptPrivacy` |
| POST | `/api/auth/dev` | Только при `ALLOW_DEV_AUTH` вне production; `devKey`, `displayName`, `acceptPrivacy` |
| GET | `/api/catalog/directions` | Семь направлений |
| GET | `/api/catalog/directions/:idOrSlug` | Направление + упражнения + метрики |
| GET | `/api/catalog/exercises` | Фильтры `directionId`, `q`, `platformOnly`, `importedOnly` |
| GET | `/api/catalog/exercises/:id` | Упражнение + версия/происхождение |
| GET | `/api/catalog/metrics?directionId=` | Метрики; 30 импортированных + 7 платформенных самооценок + 2 отдельные платформенные метрики сна (`P-SLEEP-HOURS`, `P-SLEEP-QUALITY`) |
| GET | `/api/catalog/metrics/:id` | Метрика |
| GET | `/api/catalog/challenges?directionId=` | Испытания |
| GET | `/api/catalog/challenges/:id` | Испытание |
| GET | `/api/catalog/skills?directionId=` | Навыки, связанные с упражнениями |
| GET | `/api/catalog/research` | Источники и гипотезы с исходными статусами |
| POST | `/api/telegram/webhook` | Webhook бота; требует `X-Telegram-Bot-Api-Secret-Token` |

## Защищённые маршруты

### Профиль, согласия и данные

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/me` | Профиль, направления, согласия, onboardingRequired, Telegram |
| PATCH | `/api/me` | Имя, часовой пояс, тема, бюджет, ограничения, интересы, уведомления |
| POST | `/api/auth/logout` | Отозвать все сессии пользователя (инкремент `session_version`); защищённый маршрут. Клиент различает подтверждённый серверный отзыв и локальную очистку |
| POST | `/api/me/privacy-consent` | Повторно зафиксировать согласие на обработку |
| POST | `/api/me/ai-consent` | `{allowed, recipient, consentVersion}` — согласие AI. При `allowed: true` обязательны актуальные `recipient` (recipient key) и `consentVersion` (`AI_CONSENT_VERSION`), иначе 400 `AI_CONSENT_RECIPIENT_CHANGED`; `allowed: false` — безусловный отзыв без recipient/версии |
| GET | `/api/me/consents` | Текущие согласия |
| GET | `/api/me/export` | JSON-экспорт личных данных |
| DELETE | `/api/me` | Требует `{confirm: "DELETE"}`; каскадное удаление |

### Обследование, цели, измерения

| Метод | Путь | Назначение |
|---|---|---|
| POST | `/api/onboarding` | Единое обследование; создаёт цели, самооценки, программу и задания. Для `aiProcessingAllowed: true` обязательны `aiConsentRecipient` (текущий recipient key) и `aiConsentVersion`; несовпадение → 400 `AI_CONSENT_RECIPIENT_CHANGED` |
| POST | `/api/onboarding/preview` | Предпросмотр первой недели по `timezone`, `dailyMinutes`, `priorities`, `limitations`, `excludedExerciseIds`; ничего не сохраняет |
| GET/POST | `/api/goals` | Список/создание цели |
| PATCH/DELETE | `/api/goals/:id` | Изменение статуса/содержания/удаление |
| GET/POST | `/api/measurements` | История/добавление измерения. Числовые шкалы ограничены диапазонами (`MEASUREMENT_OUT_OF_RANGE`), текстовые метрики не принимают число (`METRIC_TEXT_ONLY`), числовые требуют число (`MEASUREMENT_NUMERIC_REQUIRED`), будущие даты — 400 `FUTURE_MEASUREMENT`, дубли — 409 `DUPLICATE_MEASUREMENT`. Дата без времени: для прошедшего дня — местный полдень в UTC; для сегодняшнего дня — детерминированное начало местных суток в UTC (timestamp не в будущем; DST-исключение → текущий момент). Для date-only ввода сохраняется стабильная локальная дата `measured_on` (миграция 003); дубль ищется по ней независимо от дня повторной отправки, а для старых строк без `measured_on` — по сохранённому timestamp (местное начало суток, местный полдень, legacy `12:00 UTC`). Явно указанное время оставляет `measured_on = NULL` и допускает отдельные измерения с разными timestamp; точный дубль timestamp отклоняется. Ответ измерения содержит `measuredOn` |
| DELETE | `/api/measurements/:id` | Удалить ошибочное измерение |

### Задания и программа

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/tasks?from=&to=&status=` | Задания диапазона; сначала идемпотентно создаёт экземпляры на 14 дней |
| GET | `/api/tasks/instances/:id` | Карточка задания с результатами |
| POST | `/api/tasks/instances/:id/complete` | `completed` или `partial`; заметка, минуты, усилие, сложность, чек-лист, опционально метрика/значение |
| POST | `/api/tasks/instances/:id/skip` | Пропуск с причиной |
| POST | `/api/tasks/instances/:id/cancel` | Отмена запланированного |
| POST | `/api/tasks/instances/:id/reschedule` | `{dueDate: "YYYY-MM-DD"}` |
| POST | `/api/tasks/instances/:id/repeat` | Новый экземпляр задания; для каталожной практики проверяются текущие ограничения и исключения, нарушение → 409 `LIMITATION_BLOCKS_TASK`. История исходного задания не меняется |
| POST | `/api/tasks/custom` | Разовое/дополнительное/комплексное/проектное задание |
| GET | `/api/program?date=YYYY-MM-DD` | Программа, действующая на дату (`viewDate`, по умолчанию — сегодня): неделя, бюджет, версии. `limitations`, `excludedExerciseIds`, `blockedDirections` — актуальные сохранённые ограничения (видны сразу после replan). `currentWeek.days[]` содержит `date`, `version`, `effectiveVersionId`, `plannedTotalMinutes` (исходная сумма версии), `pausedMinutes`, `totalMinutes` (актуальная длительность активных назначений) и собирается из версии, действующей в каждую дату; у пункта есть `paused`. Три бюджета: `budgetMinutes` — действующая версия; `pendingVersion.budgetMinutes` — фактический бюджет последней запланированной версии; `plannedBudgetMinutes` — результат пересмотра после clamp к лимиту профиля. `pendingVersion` не подменяет действующую версию |
| POST | `/api/program/replan` | `{confirm: true, limitations, excludedExerciseIds?}`: сохраняет ограничения, отменяет несовместимые scheduled-задачи с сегодняшнего дня, создаёт новую версию с завтрашнего дня; история сохраняется |

### Адаптация, испытания, аналитика

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/recommendations?status=` | Рекомендации системы |
| POST | `/api/recommendations/:id/accept` | Применить; привязка к `programVersionId`, повторный расчёт на текущих данных. Устаревшая рекомендация помечается `expired`, ответ 409 `RECOMMENDATION_STALE`; актуальная создаёт новую версию программы с завтрашнего дня и сохраняет `createdProgramVersionId` в `action_json` |
| POST | `/api/recommendations/:id/dismiss` | Отклонить без изменений |
| GET | `/api/challenges/attempts?status=` | История попыток |
| GET | `/api/challenges/attempts/:id` | Попытка |
| POST | `/api/challenges/:id/start` | Начать испытание |
| POST | `/api/challenges/attempts/:id/complete` | `selfCheck: boolean[]`, `reflection`; самопроверка |
| POST | `/api/challenges/attempts/:id/abandon` | Остановить попытку |
| GET | `/api/dashboard` | Главная: задания на сегодня, неделя, направления, рекомендация, измерения |
| GET | `/api/directions` | Семь направлений с личным прогрессом |
| GET | `/api/directions/:slug` | Направление: упражнения, метрики, цели, испытания, самооценка |
| GET | `/api/analytics/overview?days=` | Реальная аналитика в родных единицах |
| GET | `/api/reports?period=week|month|quarter|year` | Отчёт за период |
| GET | `/api/history?days=` | История заданий |

### Уведомления и AI

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/notifications?limit=` | Лента уведомлений и unread |
| POST | `/api/notifications/:id/read` | Отметить прочитанным |
| POST | `/api/notifications/read-all` | Отметить всё |
| GET | `/api/ai/status` | Провайдер, модель, configured, consent, error; `connection.state` (`not_configured` / `unverified` / `api_available` / `available` / `error`), `apiReachable`, `modelVerified`, `processingLocation`, `endpointHost`, `recipientKey`, точный `dataCategories` |
| POST | `/api/ai/check` | Проверить API (`GET /models` или `/api/tags`), затем работоспособность конкретной модели фиксированным коротким техническим запросом без данных пользователя; возвращает обновлённый статус |
| POST | `/api/ai/chat` | `kind`, `message`, `history?`, `context?`; ответ с disclaimer и canRefuse |
| GET | `/api/ai/history?limit=` | Последние AI-взаимодействия (excerpts) |

## Инварианты

- Внешняя авторизация Telegram проверяется только на сервере; JWT не содержит секретов бота.
- AI-провайдер не может изменить программу, нагрузку, цели или согласия через API.
- AI-согласие привязано к версии `AI_CONSENT_VERSION`, категориям данных и хэшу получателя (provider + base URL + model); смена любого из этих параметров делает согласие недействительным. Без согласия или без настроенного получателя провайдер не вызывается; включить согласие при ненастроенном AI нельзя.
- Автоматический контекст AI не включает имя/логин, свободные заметки, `valueText` и свободный текст ограничений; история диалога ограничена шестью последними репликами.
- `POST /api/onboarding` требует явный `limitations` (минимум одно значение; `none` — отдельный осознанный ответ) и принимает `selfRatings` со значениями `0..10` или `null`. `null` означает «нет измерения»: запись в `measurements` не создаётся. Согласие AI из черновика действительно только для того же recipient key и версии условий; смена получателя требует нового подтверждения. Та же проверка действует для `POST /api/me/ai-consent`.
- Для всех 58 практик заданы операционные требования: `physicalLoad`, `equipmentRequired`, `outdoorRequired`, `requiresOtherPerson`, `publicExposure`, `psychologicalSensitivity`. Фильтрация идёт по этим требованиям, а не по названию направления; неизвестные требования исключаются из автоматического назначения. `unclear_physical_safety` / `physical_restriction` / `acute_pain_or_illness` исключают `physicalLoad`, `mental_crisis` — `psychologicalSensitivity`, `no_social_contact` — `requiresOtherPerson`/`publicExposure`, `no_public_exposure` — `publicExposure`, `no_outdoor_or_equipment` — `outdoorRequired`/`equipmentRequired`. Исключения применяются при всех версиях, replan и адаптации.
- Генератор не сокращает протокол: практика с длительностью больше бюджета не назначается; дневная сумма не превышает бюджет. Неизвестные ID практик не считаются безопасными.
- `POST /api/program/replan` требует явного `confirm: true`; приостанавливаются только scheduled-задачи, завершённая история и результаты сохраняются. Новая версия вступает в силу со следующего дня, сегодняшние несовместимые задачи отменяются. Сохранение ограничений, отмена задач, аннулирование pending-рекомендаций и создание версии выполняются в одной транзакции; при ошибке не сохраняется ничего. Бюджет берётся из последней запланированной версии, ограничивается лимитом профиля и не может увеличиться от пересмотра; увеличение — отдельное подтверждаемое действие адаптации. Единая функция `proposedReplanBudget` используется сервером и отдаётся клиенту как `plannedBudgetMinutes`.
- Исследовательская метрика `X03` («Сон», часы и качество) не изменена и не интерпретируется как часы: длительность и качество ведутся отдельными `P-SLEEP-HOURS` и `P-SLEEP-QUALITY`. Адаптация считает отдельные местные дни наблюдений (не строки) и анализирует **все** валидные значения окна для тревожных сигналов: нормальное вечернее значение не скрывает утреннее тревожное. Наблюдения с timestamp позже момента расчёта исключаются. Увеличение не предлагается без данных минимум по трём отдельным дням для длительности сна, качества сна и усталости и при отсутствии тревожного сигнала. Дата без времени трактуется как местная календарная дата (UTC+14/UTC+10/UTC−12 проверены). Тревожное измерение или X04 аннулирует pending-рекомендации; если увеличение уже принято и ещё не вступило в силу, создаётся замещающая версия с действующим бюджетом, принятая рекомендация помечается `expired`, создаётся уведомление и новая pending-рекомендация. Защита срабатывает для любого будущего увеличения относительно действующего бюджета независимо от `created_by`; replan переносит связь `createdProgramVersionId` принятой рекомендации на новую увеличенную версию.
- Программа содержит 90 дней: 12 полных недель и заключительная неделя из 6 дней; день 91 не создаётся и не отображается.
- Принятие рекомендации — отдельное явное действие пользователя; новая версия вступает в силу со следующего дня.
- Отменённые задания не входят в знаменатель соблюдения; пропуск входит и не наказывается. Запланированные на сегодня/будущее не считаются невыполнением. `taskStats.evaluated` — число итоговых заданий; при `evaluated = 0` интерфейс показывает «Нет данных», а не 0%.
- Общий индекс личности не рассчитывается и не возвращается ни одним маршрутом.
- Публичные ответы не содержат токены, секреты, номера чатов или чужие персональные данные.
