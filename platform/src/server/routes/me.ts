import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { badRequest, notFound } from '../errors.js';
import { all, run, type Db } from '../db/client.js';
import { mergeNotificationPrefs, THEME_VALUES } from '../../shared/preferences.js';
import { AI_CONSENT_VERSION, PRIVACY_VERSION } from '../../shared/legal.js';
import { listDirections } from '../services/catalog.js';
import { writeAudit } from '../services/audit.js';
import {
  acceptPrivacy,
  ensureProfile,
  getProfileByUserId,
  getUserProfile,
  hasAiConsent,
  hasPrivacyConsent,
  updateProfile,
  type ProfileRow,
} from '../services/users.js';
import { isValidTimeZone, nowIso, parseJson } from '../utils.js';
import { aiRecipientKey } from '../services/ai-recipient.js';

function serializeProfile(profile: ProfileRow) {
  return {
    displayName: profile.display_name,
    timezone: profile.timezone,
    dailyMinutes: profile.daily_minutes,
    theme: profile.theme,
    onboardingCompletedAt: profile.onboarding_completed_at,
    consents: parseJson<Record<string, unknown>>(profile.consents_json, {}),
    constraints: parseJson<Record<string, unknown>>(profile.constraints_json, {}),
    interests: parseJson<string[]>(profile.interests_json, []),
    notificationPrefs: mergeNotificationPrefs(parseJson<Record<string, unknown>>(profile.notification_prefs_json, {})),
  };
}

function serializeDirectionProfiles(db: Db, userId: string) {
  const directions = listDirections(db);
  const profiles = new Map(
    all<{
      direction_id: string;
      priority: number;
      self_rating: number | null;
      self_goal: string | null;
      notes: string | null;
    }>(db, 'SELECT * FROM direction_profiles WHERE user_id = ?', [userId]).map((row) => [row.direction_id, row]),
  );
  return directions.map((direction) => {
    const row = profiles.get(direction.id);
    return {
      ...direction,
      priority: row?.priority ?? 0,
      selfRating: row?.self_rating ?? null,
      selfGoal: row?.self_goal ?? null,
      notes: row?.notes ?? null,
    };
  });
}

export function registerMeRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/me', async (request) => {
    const auth = request.authUser!;
    const bundle = getUserProfile(ctx.db, auth.id);
    if (!bundle) throw notFound('Профиль не найден');
    const profile = bundle.profile;
    return {
      user: bundle.user,
      profile: serializeProfile(profile),
      directions: serializeDirectionProfiles(ctx.db, auth.id),
      consents: {
        privacy: hasPrivacyConsent(profile),
        aiProcessing: hasAiConsent(profile, ctx.config),
      },
      onboardingRequired: !profile.onboarding_completed_at,
      telegram: {
        linked: bundle.user.telegramUserId !== null,
        botUsername: ctx.config.telegramBotUsername || null,
        notificationsEnabled: Boolean(mergeNotificationPrefs(parseJson(profile.notification_prefs_json, {})).telegramEnabled),
      },
    };
  });

  app.patch('/api/me', async (request) => {
    const auth = request.authUser!;
    const parsed = z
      .object({
        displayName: z.string().trim().min(1).max(80).optional(),
        timezone: z.string().min(1).max(80).optional(),
        theme: z.enum(THEME_VALUES).optional(),
        dailyMinutes: z.number().int().min(15).max(240).optional(),
        constraintsText: z.string().max(3000).optional(),
        opportunitiesText: z.string().max(3000).optional(),
        interests: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
        notificationPrefs: z
          .object({
            dailyTasks: z.boolean().optional(),
            weeklyReports: z.boolean().optional(),
            challengeDeadlines: z.boolean().optional(),
            telegramEnabled: z.boolean().optional(),
            reminderHour: z.number().int().min(0).max(23).optional(),
            weeklyReportDay: z.number().int().min(0).max(6).optional(),
          })
          .optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Некорректные данные профиля', 'VALIDATION_ERROR', parsed.error.issues);
    const profile = ensureProfile(ctx.db, auth.id);
    if (parsed.data.timezone !== undefined && !isValidTimeZone(parsed.data.timezone)) {
      throw badRequest('Неизвестный часовой пояс', 'INVALID_TIMEZONE');
    }
    const patch: Record<string, unknown> = {};
    if (parsed.data.displayName !== undefined) patch.display_name = parsed.data.displayName;
    if (parsed.data.timezone !== undefined) patch.timezone = parsed.data.timezone;
    if (parsed.data.theme !== undefined) patch.theme = parsed.data.theme;
    if (parsed.data.dailyMinutes !== undefined) patch.daily_minutes = parsed.data.dailyMinutes;

    const constraints = parseJson<Record<string, unknown>>(profile.constraints_json, {});
    if (parsed.data.constraintsText !== undefined) constraints.constraints = parsed.data.constraintsText;
    if (parsed.data.opportunitiesText !== undefined) constraints.opportunities = parsed.data.opportunitiesText;
    if (parsed.data.constraintsText !== undefined || parsed.data.opportunitiesText !== undefined) {
      patch.constraints_json = JSON.stringify(constraints);
    }
    if (parsed.data.interests !== undefined) patch.interests_json = JSON.stringify(parsed.data.interests);
    if (parsed.data.notificationPrefs !== undefined) {
      const merged = mergeNotificationPrefs({
        ...mergeNotificationPrefs(parseJson(profile.notification_prefs_json, {})),
        ...parsed.data.notificationPrefs,
      });
      patch.notification_prefs_json = JSON.stringify(merged);
    }
    const updated = updateProfile(ctx.db, auth.id, patch);
    writeAudit(ctx.db, auth.id, 'profile.update', 'profile', auth.id, { fields: Object.keys(patch) });
    return { profile: serializeProfile(updated), directions: serializeDirectionProfiles(ctx.db, auth.id) };
  });

  app.post('/api/me/privacy-consent', async (request) => {
    const auth = request.authUser!;
    const parsed = z.object({ accept: z.boolean() }).safeParse(request.body);
    if (!parsed.success || !parsed.data.accept) throw badRequest('Подтвердите согласие', 'PRIVACY_CONSENT_REQUIRED');
    acceptPrivacy(ctx.db, auth.id, 'settings');
    writeAudit(ctx.db, auth.id, 'consent.privacy', 'profile', auth.id);
    return { ok: true };
  });

  app.post('/api/me/ai-consent', async (request) => {
    const auth = request.authUser!;
    const parsed = z
      .object({
        allowed: z.boolean(),
        recipient: z.string().min(1).max(128).optional(),
        consentVersion: z.string().min(1).max(128).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Некорректное значение согласия AI', 'VALIDATION_ERROR');
    if (parsed.data.allowed) {
      if (!ctx.config.aiConfigured) {
        throw badRequest('AI-провайдер не настроен: согласие с получателем данных сейчас невозможно.', 'AI_NOT_CONFIGURED');
      }
      if (
        parsed.data.recipient !== aiRecipientKey(ctx.config)
        || parsed.data.consentVersion !== AI_CONSENT_VERSION
      ) {
        // The page may have been opened before the provider/endpoint/model
        // changed. Consent is valid only for the recipient the user actually
        // saw; revocation (allowed:false) stays available unconditionally.
        throw badRequest(
          'Получатель AI-данных или условия согласия изменились. Обновите страницу и подтвердите согласие заново.',
          'AI_CONSENT_RECIPIENT_CHANGED',
        );
      }
    }
    const profile = ensureProfile(ctx.db, auth.id);
    const consents = parseJson<Record<string, unknown>>(profile.consents_json, {});
    consents.ai = {
      processingAllowed: parsed.data.allowed,
      version: AI_CONSENT_VERSION,
      acceptedAt: parsed.data.allowed ? nowIso() : null,
      recipient: parsed.data.allowed ? aiRecipientKey(ctx.config) : null,
    };
    run(ctx.db, 'UPDATE profiles SET consents_json = ?, updated_at = ? WHERE user_id = ?', [
      JSON.stringify(consents),
      nowIso(),
      auth.id,
    ]);
    writeAudit(ctx.db, auth.id, 'consent.ai', 'profile', auth.id, { allowed: parsed.data.allowed });
    return { aiProcessingAllowed: parsed.data.allowed };
  });

  app.get('/api/me/export', async (request, reply) => {
    const auth = request.authUser!;
    reply.header('Content-Disposition', 'attachment; filename="human-development-2-export.json"');
    const profile = ensureProfile(ctx.db, auth.id);
    const directions = serializeDirectionProfiles(ctx.db, auth.id);
    return {
      exportedAt: nowIso(),
      format: 'human-development-2-export@1',
      user: {
        id: auth.id,
        isDev: auth.isDev,
        telegramLinked: auth.telegramUserId !== null,
        displayName: auth.displayName,
      },
      profile: serializeProfile(profile),
      directions,
      goals: all(ctx.db, 'SELECT * FROM goals WHERE user_id = ? ORDER BY created_at', [auth.id]),
      measurements: all(ctx.db, 'SELECT * FROM measurements WHERE user_id = ? ORDER BY measured_at', [auth.id]),
      programs: all(ctx.db, 'SELECT * FROM programs WHERE user_id = ? ORDER BY created_at', [auth.id]),
      programVersions: all(
        ctx.db,
        `SELECT pv.* FROM program_versions pv JOIN programs p ON p.id = pv.program_id WHERE p.user_id = ? ORDER BY pv.created_at`,
        [auth.id],
      ),
      tasks: all(ctx.db, 'SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at', [auth.id]),
      taskInstances: all(ctx.db, 'SELECT * FROM task_instances WHERE user_id = ? ORDER BY due_date', [auth.id]),
      taskResults: all(ctx.db, 'SELECT * FROM task_results WHERE user_id = ? ORDER BY created_at', [auth.id]),
      challengeAttempts: all(ctx.db, 'SELECT * FROM challenge_attempts WHERE user_id = ? ORDER BY started_at', [auth.id]),
      recommendations: all(ctx.db, 'SELECT * FROM recommendations WHERE user_id = ? ORDER BY created_at', [auth.id]),
      notifications: all(ctx.db, 'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at', [auth.id]),
      aiInteractions: all(ctx.db, 'SELECT * FROM ai_interactions WHERE user_id = ? ORDER BY created_at', [auth.id]),
      auditLogs: all(
        ctx.db,
        'SELECT action, resource_type, resource_id, metadata_json, created_at FROM audit_logs WHERE user_id = ? ORDER BY created_at',
        [auth.id],
      ),
      notes: [
        'Экспорт содержит только данные этого пользователя.',
        'AI-фрагменты могут быть усечены; секреты и токены не хранятся в базе.',
        'Метрики разных единиц не объединены в общий индекс.',
      ],
    };
  });

  app.delete('/api/me', async (request) => {
    const auth = request.authUser!;
    const parsed = z.object({ confirm: z.literal('DELETE') }).safeParse(request.body);
    if (!parsed.success) throw badRequest('Для удаления отправьте confirm: "DELETE"', 'DELETE_CONFIRMATION_REQUIRED');
    writeAudit(ctx.db, auth.id, 'account.delete', 'user', auth.id, { selfService: true });
    run(ctx.db, 'DELETE FROM users WHERE id = ?', [auth.id]);
    return { deleted: true };
  });

  app.get('/api/me/consents', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id);
    if (!profile) throw notFound();
    return {
      privacy: hasPrivacyConsent(profile),
      aiProcessing: hasAiConsent(profile, ctx.config),
      version: PRIVACY_VERSION,
    };
  });

  app.post('/api/auth/logout', async (request) => {
    const auth = request.authUser!;
    // Incrementing the stored session version revokes every JWT issued before
    // this logout, including copies kept in Telegram CloudStorage after a
    // failed client-side removal.
    run(ctx.db, 'UPDATE users SET session_version = session_version + 1 WHERE id = ?', [auth.id]);
    writeAudit(ctx.db, auth.id, 'auth.logout', 'user', auth.id);
    return { ok: true };
  });
}
