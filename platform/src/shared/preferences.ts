export interface NotificationPrefs {
  dailyTasks: boolean;
  weeklyReports: boolean;
  challengeDeadlines: boolean;
  telegramEnabled: boolean;
  reminderHour: number;
  weeklyReportDay: number;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  dailyTasks: true,
  weeklyReports: true,
  challengeDeadlines: true,
  telegramEnabled: false,
  reminderHour: 9,
  weeklyReportDay: 0,
};

export function mergeNotificationPrefs(raw: unknown): NotificationPrefs {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const reminderHourRaw = Number(source.reminderHour);
  const weeklyReportDayRaw = Number(source.weeklyReportDay);
  return {
    dailyTasks: typeof source.dailyTasks === 'boolean' ? source.dailyTasks : DEFAULT_NOTIFICATION_PREFS.dailyTasks,
    weeklyReports:
      typeof source.weeklyReports === 'boolean' ? source.weeklyReports : DEFAULT_NOTIFICATION_PREFS.weeklyReports,
    challengeDeadlines:
      typeof source.challengeDeadlines === 'boolean'
        ? source.challengeDeadlines
        : DEFAULT_NOTIFICATION_PREFS.challengeDeadlines,
    telegramEnabled:
      typeof source.telegramEnabled === 'boolean' ? source.telegramEnabled : DEFAULT_NOTIFICATION_PREFS.telegramEnabled,
    reminderHour: Number.isInteger(reminderHourRaw) && reminderHourRaw >= 0 && reminderHourRaw <= 23 ? reminderHourRaw : DEFAULT_NOTIFICATION_PREFS.reminderHour,
    weeklyReportDay:
      Number.isInteger(weeklyReportDayRaw) && weeklyReportDayRaw >= 0 && weeklyReportDayRaw <= 6
        ? weeklyReportDayRaw
        : DEFAULT_NOTIFICATION_PREFS.weeklyReportDay,
  };
}

export const THEME_VALUES = ['light', 'dark', 'system'] as const;
export type ThemeValue = (typeof THEME_VALUES)[number];
