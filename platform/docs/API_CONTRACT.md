# API-контракт HUMAN DEVELOPMENT 2.0

База: `/api`. Формат: JSON. Аутентификация защищённых маршрутов — `Authorization: Bearer <JWT>`. Ошибка:

```json
{ "error": { "code": "CODE", "message": "Понятное сообщение", "details": [] } }
```

JWT подписывается HS256, срок 30 дней. Публичные данные каталога не содержат персональных записей. Все пользовательские запросы фильтруются по `user_id`; обращение к чужому объекту даёт 404.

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
| GET | `/api/catalog/metrics?directionId=` | Метрики; 30 импортированных + 7 платформенных самооценок |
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
| POST | `/api/me/privacy-consent` | Повторно зафиксировать согласие на обработку |
| POST | `/api/me/ai-consent` | `{allowed: boolean}` — отдельное согласие AI |
| GET | `/api/me/consents` | Текущие согласия |
| GET | `/api/me/export` | JSON-экспорт личных данных |
| DELETE | `/api/me` | Требует `{confirm: "DELETE"}`; каскадное удаление |

### Обследование, цели, измерения

| Метод | Путь | Назначение |
|---|---|---|
| POST | `/api/onboarding` | Единое обследование; создаёт цели, самооценки, программу и задания |
| POST | `/api/onboarding/preview` | Предпросмотр первой недели по `timezone`, `dailyMinutes`, `priorities`, `limitations`, `excludedExerciseIds`; ничего не сохраняет |
| GET/POST | `/api/goals` | Список/создание цели |
| PATCH/DELETE | `/api/goals/:id` | Изменение статуса/содержания/удаление |
| GET/POST | `/api/measurements` | История/добавление измерения |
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
| POST | `/api/tasks/instances/:id/repeat` | Новый экземпляр задания |
| POST | `/api/tasks/custom` | Разовое/дополнительное/комплексное/проектное задание |
| GET | `/api/program` | Текущая программа, неделя, бюджет, версии, `limitations`, `excludedExerciseIds`, `blockedDirections` |

### Адаптация, испытания, аналитика

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/recommendations?status=` | Рекомендации системы |
| POST | `/api/recommendations/:id/accept` | Применить; создаёт новую версию программы с завтрашнего дня |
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
| GET | `/api/ai/status` | Провайдер, модель, configured, consent, error; `connection.state` (`not_configured` / `unverified` / `available` / `error`), `processingLocation` (`local` / `external`), точный `dataCategories` |
| POST | `/api/ai/check` | Проверить соединение с настроенным провайдером (`GET /models` или `/api/tags`), не передавая пользовательский контекст; возвращает обновлённый статус |
| POST | `/api/ai/chat` | `kind`, `message`, `history?`, `context?`; ответ с disclaimer и canRefuse |
| GET | `/api/ai/history?limit=` | Последние AI-взаимодействия (excerpts) |

## Инварианты

- Внешняя авторизация Telegram проверяется только на сервере; JWT не содержит секретов бота.
- AI-провайдер не может изменить программу, нагрузку, цели или согласия через API.
- AI-согласие привязано к версии `AI_CONSENT_VERSION` и категориям переданных данных; старое согласие без актуальной версии не считается действующим. Без согласия провайдер не вызывается.
- Автоматический контекст AI не включает имя/логин, свободные заметки, `valueText` и свободный текст ограничений; история диалога ограничена шестью последними репликами.
- `POST /api/onboarding` требует явный `limitations` (минимум одно значение; `none` — отдельный осознанный ответ) и принимает `selfRatings` со значениями `0..10` или `null`. `null` означает «нет измерения»: запись в `measurements` не создаётся.
- `limitations` блокируют автоматическое назначение: `unclear_physical_safety` / `physical_restriction` / `acute_pain_or_illness` — физические практики, `mental_crisis` — психологические, `no_social_contact` — социальные; `no_public_exposure` и `no_outdoor_or_equipment` исключают соответствующие практики. Исключения применяются при всех последующих версиях программы.
- Принятие рекомендации — отдельное явное действие пользователя; новая версия вступает в силу со следующего дня.
- Отменённые задания не входят в знаменатель соблюдения; пропуск входит и не наказывается. Запланированные на сегодня/будущее не считаются невыполнением. `taskStats.evaluated` — число итоговых заданий; при `evaluated = 0` интерфейс показывает «Нет данных», а не 0%.
- Общий индекс личности не рассчитывается и не возвращается ни одним маршрутом.
- Публичные ответы не содержат токены, секреты, номера чатов или чужие персональные данные.
