import { all, get, run, type Db } from '../db/client.js';
import type { AppConfig } from '../config.js';
import { DEFAULT_NOTIFICATION_PREFS, mergeNotificationPrefs } from '../../shared/preferences.js';
import { getTaskStats } from './analytics.js';
import { ensureTaskInstances } from './program.js';
import { TelegramClient } from './telegram.js';
import { addDays, localDate, localTimeParts, newId, nowIso, parseJson, startOfWeek } from '../utils.js';

interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  dedupe_key: string;
  read_status: string;
  delivery_status: string;
  attempts: number;
  telegram_message_id: number | null;
  sent_at: string | null;
  created_at: string;
  read_at: string | null;
}

interface NotificationWithUserRow extends NotificationRow {
  telegram_chat_id: number | null;
  prefs_json: string;
}

interface SchedulerUserRow {
  id: string;
  telegram_chat_id: number | null;
  timezone: string;
  prefs_json: string;
}

export interface NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readStatus: string;
  deliveryStatus: string;
  attempts: number;
  sentAt: string | null;
  createdAt: string;
  readAt: string | null;
}

export function mapNotification(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    link: row.link,
    readStatus: row.read_status,
    deliveryStatus: row.delivery_status,
    attempts: row.attempts,
    sentAt: row.sent_at,
    createdAt: row.created_at,
    readAt: row.read_at,
  };
}

export function listNotifications(db: Db, userId: string, limit = 100): { notifications: NotificationDto[]; unread: number } {
  const rows = all<NotificationRow>(
    db,
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
    [userId, Math.min(Math.max(limit, 1), 300)],
  );
  const unread =
    get<{ count: number }>(db, "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_status = 'unread'", [
      userId,
    ])?.count ?? 0;
  return { notifications: rows.map(mapNotification), unread };
}

export function enqueueNotification(
  db: Db,
  config: AppConfig,
  userId: string,
  input: { type: string; title: string; body: string; link?: string | null; dedupeKey: string },
): { inserted: boolean; id: string; deliveryStatus: string } {
  const channel = get<{ telegram_chat_id: number | null; prefs_json: string }>(
    db,
    `SELECT u.telegram_chat_id, p.notification_prefs_json AS prefs_json
     FROM users u JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`,
    [userId],
  );
  const prefs = channel ? mergeNotificationPrefs(parseJson(channel.prefs_json, {})) : DEFAULT_NOTIFICATION_PREFS;
  const canTelegram = Boolean(config.telegramBotToken && channel?.telegram_chat_id && prefs.telegramEnabled);
  const deliveryStatus = canTelegram ? 'pending' : 'skipped';
  const existing = get<{ id: string; delivery_status: string }>(
    db,
    'SELECT id, delivery_status FROM notifications WHERE user_id = ? AND dedupe_key = ?',
    [userId, input.dedupeKey],
  );
  if (existing) return { inserted: false, id: existing.id, deliveryStatus: existing.delivery_status };
  const id = newId();
  const inserted = run(
    db,
    `INSERT OR IGNORE INTO notifications (id, user_id, type, title, body, link, dedupe_key, delivery_status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, input.type, input.title, input.body, input.link ?? null, input.dedupeKey, deliveryStatus, nowIso()],
  );
  return { inserted: inserted > 0, id, deliveryStatus };
}

export function markNotificationRead(db: Db, userId: string, id: string): NotificationDto | undefined {
  const now = nowIso();
  run(db, "UPDATE notifications SET read_status = 'read', read_at = ? WHERE id = ? AND user_id = ?", [now, id, userId]);
  const row = get<NotificationRow>(db, 'SELECT * FROM notifications WHERE id = ? AND user_id = ?', [id, userId]);
  return row ? mapNotification(row) : undefined;
}

export function markAllNotificationsRead(db: Db, userId: string): number {
  const now = nowIso();
  return run(
    db,
    "UPDATE notifications SET read_status = 'read', read_at = ? WHERE user_id = ? AND read_status = 'unread'",
    [now, userId],
  );
}

export async function deliverPendingNotifications(
  db: Db,
  config: AppConfig,
  client: TelegramClient,
  limit = 50,
): Promise<{ sent: number; failed: number; skipped: number }> {
  const summary = { sent: 0, failed: 0, skipped: 0 };
  if (!config.telegramBotToken) return summary;
  const pending = all<NotificationWithUserRow>(
    db,
    `SELECT n.*, u.telegram_chat_id, p.notification_prefs_json AS prefs_json
     FROM notifications n
     JOIN users u ON u.id = n.user_id
     JOIN profiles p ON p.user_id = u.id
     WHERE n.delivery_status = 'pending' AND u.telegram_chat_id IS NOT NULL
     ORDER BY n.created_at ASC LIMIT ?`,
    [limit],
  );
  for (const row of pending) {
    const prefs = mergeNotificationPrefs(parseJson(row.prefs_json, {}));
    if (!prefs.telegramEnabled || !row.telegram_chat_id) {
      run(db, "UPDATE notifications SET delivery_status = 'skipped' WHERE id = ? AND delivery_status = 'pending'", [row.id]);
      summary.skipped += 1;
      continue;
    }
    const claimed = run(
      db,
      "UPDATE notifications SET delivery_status = 'sending', attempts = attempts + 1 WHERE id = ? AND delivery_status = 'pending'",
      [row.id],
    );
    if (claimed === 0) continue;
    const appLink = row.link ? `${config.appUrl.replace(/\/$/, '')}${row.link}` : config.appUrl;
    const text = `${row.title}\n\n${row.body}${appLink ? `\n\n${appLink}` : ''}`;
    try {
      const result = await client.sendMessage(row.telegram_chat_id, text, { replyMarkup: client.webAppButton() ?? undefined });
      run(
        db,
        `UPDATE notifications SET delivery_status = 'sent', telegram_message_id = ?, sent_at = ?, last_error = NULL
         WHERE id = ?`,
        [result.messageId, nowIso(), row.id],
      );
      summary.sent += 1;
    } catch (error) {
      const attempts = row.attempts + 1;
      const message = error instanceof Error ? error.message.slice(0, 300) : 'Telegram delivery failed';
      run(
        db,
        `UPDATE notifications SET delivery_status = ?, last_error = ? WHERE id = ?`,
        [attempts >= 3 ? 'failed' : 'pending', message, row.id],
      );
      summary.failed += 1;
    }
  }
  return summary;
}

export async function runSchedulerTick(
  db: Db,
  config: AppConfig,
  now = new Date(),
  client = new TelegramClient(config),
): Promise<{ enabled: boolean; created: number; delivery: { sent: number; failed: number; skipped: number } }> {
  if (!config.schedulerEnabled) return { enabled: false, created: 0, delivery: { sent: 0, failed: 0, skipped: 0 } };
  let created = 0;
  const users = all<SchedulerUserRow>(
    db,
    `SELECT u.id, u.telegram_chat_id, p.timezone, p.notification_prefs_json AS prefs_json
     FROM users u JOIN profiles p ON p.user_id = u.id
     WHERE p.onboarding_completed_at IS NOT NULL`,
  );
  for (const user of users) {
    const prefs = mergeNotificationPrefs(parseJson(user.prefs_json, {}));
    const time = localTimeParts(now, user.timezone);
    ensureTaskInstances(db, user.id, { throughDays: 7, now });
    if (time.hour !== prefs.reminderHour) continue;

    if (prefs.dailyTasks) {
      const tasks = all<{ title: string; duration_min: number }>(
        db,
        `SELECT t.title, t.duration_min
         FROM task_instances ti JOIN tasks t ON t.id = ti.task_id
         WHERE ti.user_id = ? AND ti.due_date = ? AND ti.status IN ('scheduled', 'partial')
         ORDER BY ti.created_at LIMIT 8`,
        [user.id, time.date],
      );
      if (tasks.length > 0) {
        const result = enqueueNotification(db, config, user.id, {
          type: 'daily_tasks',
          title: 'План на сегодня',
          body: tasks.map((task) => `• ${task.title} — ${task.duration_min} мин`).join('\n'),
          link: '/app/calendar',
          dedupeKey: `daily:${time.date}`,
        });
        if (result.inserted) created += 1;
      }
    }

    if (prefs.weeklyReports && time.weekday === prefs.weeklyReportDay) {
      const weekEnd = time.date;
      const weekStart = addDays(weekEnd, -6);
      const stats = getTaskStats(db, user.id, weekStart, weekEnd);
      const adherenceText = stats.evaluated > 0
        ? `${(stats.adherence * 100).toFixed(0)}% по ${stats.evaluated} итоговым заданиям`
        : 'пока нет данных: запланированные задания ещё не стали итоговыми';
      const result = enqueueNotification(db, config, user.id, {
        type: 'weekly_report',
        title: 'Недельный обзор',
        body: `Соблюдение: ${adherenceText}. Выполнено: ${stats.completed} из ${stats.total} заданий; частично: ${stats.partial}; пропущено: ${stats.skipped}.`,
        link: '/app/analytics',
        dedupeKey: `weekly:${startOfWeek(weekEnd)}`,
      });
      if (result.inserted) created += 1;
    }

    if (prefs.challengeDeadlines) {
      const attempts = all<{ id: string; title: string; due_date: string }>(
        db,
        `SELECT a.id, c.title, a.due_date FROM challenge_attempts a JOIN challenges c ON c.id = a.challenge_id
         WHERE a.user_id = ? AND a.status = 'active' AND a.due_date <= ?`,
        [user.id, addDays(time.date, 1)],
      );
      for (const attempt of attempts) {
        const result = enqueueNotification(db, config, user.id, {
          type: 'challenge_deadline',
          title: 'Срок испытания',
          body: `«${attempt.title}» — срок ${attempt.due_date}. Это напоминание, а не требование завершить любой ценой.`,
          link: '/app/challenges',
          dedupeKey: `challenge_due:${attempt.id}:${attempt.due_date}`,
        });
        if (result.inserted) created += 1;
      }
    }
  }
  const delivery = await deliverPendingNotifications(db, config, client);
  return { enabled: true, created, delivery };
}

export function startScheduler(
  db: Db,
  config: AppConfig,
  onError?: (error: unknown) => void,
): () => void {
  let stopped = false;
  let timer: NodeJS.Timeout | null = null;
  const tick = async () => {
    if (stopped) return;
    try {
      await runSchedulerTick(db, config, new Date());
    } catch (error) {
      onError?.(error);
    }
    if (!stopped) timer = setTimeout(tick, config.schedulerIntervalMs);
  };
  timer = setTimeout(tick, 1000);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}

export function localDayLabel(date: Date, timezone: string): string {
  return localDate(date, timezone);
}
