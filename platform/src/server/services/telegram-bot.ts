import { all, get, run, type Db } from '../db/client.js';
import type { AppConfig } from '../config.js';
import { addDays, localDate, nowIso, parseJson } from '../utils.js';
import { DEFAULT_NOTIFICATION_PREFS, mergeNotificationPrefs } from '../../shared/preferences.js';
import { ensureTaskInstances } from './program.js';
import { TelegramClient } from './telegram.js';

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: { id: number; first_name?: string; username?: string };
    chat?: { id: number; type?: string };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name?: string };
    data?: string;
  };
}

interface BotUserRow {
  id: string;
  telegram_chat_id: number | null;
  timezone: string;
  prefs_json: string;
  onboarding_completed_at: string | null;
}

function findUserByTelegramId(db: Db, telegramUserId: number): BotUserRow | undefined {
  return get<BotUserRow>(
    db,
    `SELECT u.id, u.telegram_chat_id, p.timezone, p.notification_prefs_json AS prefs_json, p.onboarding_completed_at
     FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.telegram_user_id = ?`,
    [telegramUserId],
  );
}

function messageWithAppLink(client: TelegramClient, text: string, startParam?: string): { text: string; replyMarkup?: Record<string, unknown> } {
  const button = client.webAppButton();
  const startLink = client.directStartLink(startParam);
  let finalText = text;
  if (startLink) finalText += `\n\n${startLink}`;
  return { text: finalText, replyMarkup: button ?? undefined };
}

function helpText(): string {
  return [
    'HUMAN DEVELOPMENT 2.0 — личная платформа развития.',
    'Команды:',
    '/start — открыть приложение и инструкцию',
    '/today — задания на сегодня',
    '/help — эта справка',
    '',
    'Напоминания и отчёты приходят только при включённых уведомлениях в настройках. Приложение не является медицинской рекомендацией; психологические практики не заменяют лечение.',
  ].join('\n');
}

export async function processTelegramUpdate(
  db: Db,
  config: AppConfig,
  client: TelegramClient,
  update: TelegramUpdate,
): Promise<string> {
  const existing = get<{ result: string | null }>(db, 'SELECT result FROM telegram_updates WHERE update_id = ?', [update.update_id]);
  if (existing?.result === 'done' || existing?.result === 'processing') return 'duplicate';
  if (existing) {
    run(db, "UPDATE telegram_updates SET result = 'processing', processed_at = ? WHERE update_id = ?", [nowIso(), update.update_id]);
  } else {
    run(db, "INSERT INTO telegram_updates (update_id, processed_at, result) VALUES (?, ?, 'processing')", [
      update.update_id,
      nowIso(),
    ]);
  }
  try {
    const message = update.message;
    if (!message || !message.chat || !message.from) {
      run(db, "UPDATE telegram_updates SET result = 'done', processed_at = ? WHERE update_id = ?", [nowIso(), update.update_id]);
      return 'ignored';
    }
    const chatId = message.chat.id;
    const telegramUserId = message.from.id;
    const text = (message.text ?? '').trim();
    const command = text.split(/\s+/)[0]?.split('@')[0]?.toLowerCase() ?? '';
    const payload = text.split(/\s+/)[1];
    const user = findUserByTelegramId(db, telegramUserId);
    if (user && user.telegram_chat_id !== chatId) {
      run(db, 'UPDATE users SET telegram_chat_id = ? WHERE id = ?', [chatId, user.id]);
    }

    if (command === '/start') {
      const response = messageWithAppLink(client, `Добро пожаловать.\n\n${helpText()}`, payload);
      await client.sendMessage(chatId, response.text, { replyMarkup: response.replyMarkup });
    } else if (command === '/help') {
      await client.sendMessage(chatId, helpText(), { replyMarkup: client.webAppButton() ?? undefined });
    } else if (command === '/today') {
      if (!user || !user.onboarding_completed_at) {
        await client.sendMessage(chatId, 'Сначала откройте приложение, примите условия и завершите первичное обследование.', {
          replyMarkup: client.webAppButton() ?? undefined,
        });
      } else {
        ensureTaskInstances(db, user.id, { throughDays: 14 });
        const timezone = user.timezone;
        const today = localDate(new Date(), timezone);
        const rows = all<{ title: string; status: string; duration_min: number; due_date: string }>(
          db,
          `SELECT t.title, ti.status, t.duration_min, ti.due_date
           FROM task_instances ti JOIN tasks t ON t.id = ti.task_id
           WHERE ti.user_id = ? AND ti.due_date = ? AND ti.status != 'cancelled'
           ORDER BY ti.created_at`,
          [user.id, today],
        );
        const lines = rows.slice(0, 8).map((row) => `• ${row.title} — ${row.duration_min} мин, ${row.status === 'completed' ? 'выполнено' : row.status === 'partial' ? 'частично' : row.status === 'skipped' ? 'пропущено' : 'запланировано'}`);
        const body =
          rows.length === 0
            ? `На ${today} заданий нет. Программа или календарь могут быть изменены в приложении.`
            : `Задания на ${today}:\n${lines.join('\n')}${rows.length > 8 ? `\n…ещё ${rows.length - 8}` : ''}`;
        const prefs = mergeNotificationPrefs(parseJson(user.prefs_json, {}));
        const footer = prefs.telegramEnabled
          ? '\n\nОткрыть приложение и отметить результат.'
          : '\n\nУведомления в Telegram выключены; это ответ на ваш запрос /today.';
        await client.sendMessage(chatId, `${body}${footer}`, { replyMarkup: client.webAppButton() ?? undefined });
      }
    } else {
      await client.sendMessage(chatId, `Неизвестная команда. ${helpText()}`, { replyMarkup: client.webAppButton() ?? undefined });
    }
    run(db, "UPDATE telegram_updates SET result = 'done', processed_at = ? WHERE update_id = ?", [nowIso(), update.update_id]);
    return 'done';
  } catch (error) {
    run(db, "UPDATE telegram_updates SET result = 'failed', processed_at = ? WHERE update_id = ?", [nowIso(), update.update_id]);
    throw error;
  }
}

export function telegramUpdateForTests(updateId: number, telegramUserId: number, chatId: number, text: string): TelegramUpdate {
  return {
    update_id: updateId,
    message: {
      message_id: 1,
      from: { id: telegramUserId, first_name: 'Тест' },
      chat: { id: chatId, type: 'private' },
      text,
    },
  };
}

export function disabledSchedulerSummary(): { dailyTasks: boolean; weeklyReports: boolean; challengeDeadlines: boolean } {
  const defaults = DEFAULT_NOTIFICATION_PREFS;
  return {
    dailyTasks: defaults.dailyTasks,
    weeklyReports: defaults.weeklyReports,
    challengeDeadlines: defaults.challengeDeadlines,
  };
}

export function addDaysForBot(date: string, days: number): string {
  return addDays(date, days);
}
