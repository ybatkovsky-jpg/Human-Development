# Эксплуатация HUMAN DEVELOPMENT 2.0

## 1. Запуск и здоровье

- `GET /api/health` — `status`, `version`, `database`, счётчики каталога.
- Логи Fastify/pino — JSON; в production уровень задаётся `LOG_LEVEL`.
- Один экземпляр Node с SQLite. Для нескольких экземпляров или высокой конкурентной записи нужна отдельная миграция на PostgreSQL; текущая версия не заявляет multi-instance.

## 2. Планировщик и уведомления

- Scheduler запускается внутри API-процесса (`SCHEDULER_ENABLED=true`), интервал по умолчанию 10 минут.
- В локальном часовом поясе пользователя проверяется час напоминания (`notification_prefs_json.reminderHour`).
- Создаются: дневной дайджест, недельный обзор (по выбранному дню), напоминания о сроках активных испытаний.
- Записи в `notifications` идемпотентны по `(user_id, dedupe_key)`. Доставка: `pending → sending → sent|pending|failed`; после 3 неудачных попыток — `failed`. Если Telegram выключен/не привязан — `skipped`, но in-app запись остаётся.
- Проверка: `tests/integrations.spec.ts` проверяет двойной вызов scheduler без повторной отправки и protocol-доставку в локальный HTTP-двойник Telegram.

## 3. Telegram

- Webhook: `POST /api/telegram/webhook`, заголовок `X-Telegram-Bot-Api-Secret-Token` сверяется с `TELEGRAM_WEBHOOK_SECRET`.
- `update_id` уникален в `telegram_updates`; повторный update возвращает `duplicate` и не отправляет сообщение ещё раз.
- Команды: `/start`, `/today`, `/help`.
- При отсутствии токена webhook возвращает 503. При отсутствии секрета — 503; неверный секрет — 401.
- Для диагностики смотрите `notifications.last_error` (не содержит токен) и `telegram_updates.result`.

## 4. AI

- `AI_PROVIDER=none` — функции AI недоступны, UI честно сообщает; остальные функции работают.
- `GET /api/ai/status` — configured, model, provider, consent.
- `POST /api/ai/chat` требует согласие `ai.processingAllowed` и настроенный провайдер; ошибки провайдера возвращаются как 502 без секретов.
- `ai_interactions` хранит провайдера, модель, тип, статус, длительность и короткие фрагменты; полный системный промпт там не хранится.
- AI не имеет права мутировать данные программы; это ограничение реализации, а не только договорённость.
- При смене провайдера/модели перезапустите API; история сохраняется.

## 5. Пользовательские данные

- Экспорт: `GET /api/me/export` (UI: Настройки → Экспортировать JSON).
- Удаление: `DELETE /api/me` с `{confirm:"DELETE"}`; удаляет пользователя и каскадные таблицы. Audit logs теряют `user_id` (`ON DELETE SET NULL`), не содержат PII в metadata.
- Не включайте реальные `.env`, `data/*.db`, `backups/`, `test-results/` и `playwright-report/` в коммиты.
- Перед удалением production-данных владелец должен убедиться в наличии проверенной резервной копии, если это требуется политикой.

## 6. Миграции и обновления

```powershell
npm run db:migrate
npm run seed:catalog
```

Seed-импорт обновляет справочные данные (направления, упражнения, метрики, источники, испытания) и не создаёт пользователей. После обновления проверьте `/api/health`, вход и `npm test`.

## 7. Резервные копии

- Локально: `npm run db:backup` → `backups/human2-<timestamp>.db`; выполняется `VACUUM INTO` + integrity check.
- Восстановление испытывайте на отдельной копии/стенде, не поверх живого production.
- Для production настройте внешнее расписание и хранение вне хоста; сведите риск потери данных к согласованному RPO/RTO. В текущей среде эти параметры владельцем не утверждены.

## 8. Типовые проблемы

| Симптом | Проверка |
|---|---|
| API не стартует | `SESSION_SECRET` отсутствует/короче 32 символов в production; порт занят; каталог БД недоступен |
| 401 на личных маршрутах | JWT истёк/недействителен; после удаления пользователя или смены секрета войдите снова |
| 503 на Telegram auth/webhook | не задан `TELEGRAM_BOT_TOKEN` или `TELEGRAM_WEBHOOK_SECRET`; проверьте `GET /api/config` |
| Telegram 401 | неверный `X-Telegram-Bot-Api-Secret-Token` или устаревший initData |
| AI 503 | `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, ключ; проверьте `/api/ai/status` |
| Уведомления не доставляются | `telegramEnabled`, привязанный chat_id, токен, `pending/failed`, `last_error` |
| Задание не появляется | проверьте бюджет, дату, флаги `active`, `task_instances`; `ensureTaskInstances` создаёт 14 дней вперёд |
| Аккаунт не удаляется | требуется точный `confirm: "DELETE"`; в UI введите `УДАЛИТЬ` |

## 9. Мониторинг и журналирование

В production подключите сбор логов stdout/stderr, метрики процесса и алерты на `5xx`, ошибки AI/Telegram, заполнение диска и неудачные резервные копии. В приложении уже есть `/api/health`, audit log и таблица уведомлений; внешний APM/мониторинг в этой среде не настроен.
