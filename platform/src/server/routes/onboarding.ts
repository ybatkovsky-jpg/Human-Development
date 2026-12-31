import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all, run, transaction } from '../db/client.js';
import { badRequest, conflict } from '../errors.js';
import { mergeNotificationPrefs } from '../../shared/preferences.js';
import { AI_CONSENT_VERSION, PRIVACY_VERSION } from '../../shared/legal.js';
import { getDirection, getExercise, listDirections } from '../services/catalog.js';
import { writeAudit } from '../services/audit.js';
import { buildProgramContent, ensureTaskInstances, generateProgram } from '../services/program.js';
import {
  ensureProfile,
  getProfileByUserId,
  hasPrivacyConsent,
  markOnboardingComplete,
} from '../services/users.js';
import { isValidTimeZone, localDate, newId, nowIso, parseJson } from '../utils.js';
import {
  LIMITATION_CODES,
  normalizeExcludedExerciseIds,
  normalizeLimitations,
  type LimitationCode,
} from '../../shared/constraints.js';
import { aiRecipientKey } from '../services/ai-recipient.js';

const directionEnum = z.enum(['physical', 'intellectual', 'psychological', 'moral', 'social', 'creative', 'practical']);
const selfRatingShape = {
  physical: z.number().int().min(0).max(10).nullable(),
  intellectual: z.number().int().min(0).max(10).nullable(),
  psychological: z.number().int().min(0).max(10).nullable(),
  moral: z.number().int().min(0).max(10).nullable(),
  social: z.number().int().min(0).max(10).nullable(),
  creative: z.number().int().min(0).max(10).nullable(),
  practical: z.number().int().min(0).max(10).nullable(),
};
const limitationsSchema = z.array(z.enum(LIMITATION_CODES)).min(1).max(LIMITATION_CODES.length);
const excludedSchema = z.array(z.string().min(2).max(40)).max(100).default([]);

const onboardingSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().min(1).max(80),
  dailyMinutes: z.number().int().min(15).max(240),
  primaryGoal: z.string().trim().min(3).max(300),
  priorities: z.array(directionEnum).min(1).max(3),
  selfRatings: z.object(selfRatingShape),
  limitations: limitationsSchema,
  excludedExerciseIds: excludedSchema,
  constraintsText: z.string().max(3000).default(''),
  opportunitiesText: z.string().max(3000).default(''),
  interests: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  aiProcessingAllowed: z.boolean().default(false),
  aiConsentRecipient: z.string().min(1).max(128).optional(),
  aiConsentVersion: z.string().min(1).max(128).optional(),
  telegramNotifications: z.boolean().default(false),
});

const previewSchema = z.object({
  timezone: z.string().min(1).max(80),
  dailyMinutes: z.number().int().min(15).max(240),
  priorities: z.array(directionEnum).min(1).max(3),
  limitations: limitationsSchema,
  excludedExerciseIds: excludedSchema,
});

function validateLimitations(input: LimitationCode[]): LimitationCode[] {
  const normalized = normalizeLimitations(input);
  if (normalized.length === 0) {
    throw badRequest('Укажите хотя бы одно ограничение или «Нет известных ограничений».', 'LIMITATIONS_REQUIRED');
  }
  return normalized;
}

function validateExcludedIds(ctx: AppContext, input: string[]): string[] {
  const ids = normalizeExcludedExerciseIds(input);
  for (const id of ids) {
    if (!getExercise(ctx.db, id)) throw badRequest(`Неизвестная практика: ${id}`, 'UNKNOWN_EXERCISE');
  }
  return ids;
}

export function registerOnboardingRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post('/api/onboarding/preview', async (request) => {
    const auth = request.authUser!;
    const parsed = previewSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте параметры предварительного плана', 'VALIDATION_ERROR', parsed.error.issues);
    if (!isValidTimeZone(parsed.data.timezone)) throw badRequest('Неизвестный часовой пояс', 'INVALID_TIMEZONE');
    const priorities = [...new Set(parsed.data.priorities)];
    for (const priority of priorities) {
      if (!getDirection(ctx.db, priority)) throw badRequest(`Неизвестное направление: ${priority}`, 'UNKNOWN_DIRECTION');
    }
    const limitations = validateLimitations(parsed.data.limitations);
    const excludedExerciseIds = validateExcludedIds(ctx, parsed.data.excludedExerciseIds);
    const today = localDate(new Date(), parsed.data.timezone);
    const endDate = new Date(`${today}T00:00:00Z`);
    endDate.setUTCDate(endDate.getUTCDate() + 89);
    const content = buildProgramContent(ctx.db, {
      userId: auth.id,
      budgetMinutes: parsed.data.dailyMinutes,
      priorities,
      startDate: today,
      endDate: endDate.toISOString().slice(0, 10),
      limitations,
      excludedExerciseIds,
    });
    const week = content.weeks[0];
    return {
      week,
      budgetMinutes: content.budgetMinutes,
      priorities: content.priorities,
      notes: content.notes,
      limitations: content.limitations,
      excludedExerciseIds: content.excludedExerciseIds,
      blockedDirections: content.blockedDirections,
      exercises: week.days.flatMap((day) =>
        day.items.map((item) => {
          const exercise = getExercise(ctx.db, item.exerciseId);
          return {
            id: item.exerciseId,
            name: exercise?.name ?? item.exerciseId,
            directionId: exercise?.directionId,
            directionName: exercise?.directionName,
            durationMin: item.minutes,
            safety: exercise?.safety ?? null,
          };
        }),
      ),
    };
  });

  app.post('/api/onboarding', async (request, reply) => {
    const auth = request.authUser!;
    const parsed = onboardingSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте поля первичного обследования', 'VALIDATION_ERROR', parsed.error.issues);
    if (!isValidTimeZone(parsed.data.timezone)) throw badRequest('Неизвестный часовой пояс', 'INVALID_TIMEZONE');
    const profile = getProfileByUserId(ctx.db, auth.id) ?? ensureProfile(ctx.db, auth.id);
    if (!hasPrivacyConsent(profile)) throw badRequest('Сначала примите согласие на обработку данных', 'PRIVACY_CONSENT_REQUIRED');
    if (profile.onboarding_completed_at) throw conflict('Первичное обследование уже завершено', 'ONBOARDING_ALREADY_COMPLETED');
    if (parsed.data.aiProcessingAllowed && !ctx.config.aiConfigured) {
      throw badRequest('AI-провайдер не настроен: согласие с получателем данных сейчас невозможно.', 'AI_NOT_CONFIGURED');
    }
    if (
      parsed.data.aiProcessingAllowed
      && (
        parsed.data.aiConsentRecipient !== aiRecipientKey(ctx.config)
        || parsed.data.aiConsentVersion !== AI_CONSENT_VERSION
      )
    ) {
      // A draft saved while provider A was configured may be submitted after
      // provider B replaced it. The stored boolean is not enough: the consent
      // must carry the exact recipient key and legal version the user saw.
      throw badRequest(
        'Получатель AI-данных или условия согласия изменились. Вернитесь к шагу согласия и подтвердите его заново.',
        'AI_CONSENT_RECIPIENT_CHANGED',
      );
    }

    for (const priority of parsed.data.priorities) {
      if (!getDirection(ctx.db, priority)) throw badRequest(`Неизвестное направление: ${priority}`, 'UNKNOWN_DIRECTION');
    }
    const priorities = [...new Set(parsed.data.priorities)];
    const limitations = validateLimitations(parsed.data.limitations);
    const excludedExerciseIds = validateExcludedIds(ctx, parsed.data.excludedExerciseIds);
    const directions = listDirections(ctx.db);
    const selfMetricByDirection = new Map(
      all<{ id: string; direction_id: string }>(ctx.db, "SELECT id, direction_id FROM metrics WHERE origin = 'platform:self-rating'").map(
        (row) => [row.direction_id, row.id],
      ),
    );
    for (const direction of directions) {
      if (!selfMetricByDirection.has(direction.id)) {
        throw new Error(`Self-rating metric is missing for ${direction.id}`);
      }
    }

    const now = nowIso();
    const timezone = parsed.data.timezone;
    const dailyMinutes = parsed.data.dailyMinutes;
    const currentConsents = parseJson<Record<string, unknown>>(profile.consents_json, {});
    const currentPrefs = mergeNotificationPrefs(parseJson(profile.notification_prefs_json, {}));
    const nextPrefs = { ...currentPrefs, telegramEnabled: parsed.data.telegramNotifications };
    const consents = {
      ...currentConsents,
      privacyAcceptedAt: currentConsents.privacyAcceptedAt ?? now,
      privacyVersion: PRIVACY_VERSION,
      ai: {
        processingAllowed: parsed.data.aiProcessingAllowed,
        version: AI_CONSENT_VERSION,
        acceptedAt: parsed.data.aiProcessingAllowed ? now : null,
        recipient: parsed.data.aiProcessingAllowed ? aiRecipientKey(ctx.config) : null,
      },
    };

    const today = localDate(new Date(), timezone);
    const goalId = newId();

    transaction(ctx.db, () => {
      run(
        ctx.db,
        `UPDATE profiles SET display_name = COALESCE(?, display_name), timezone = ?, daily_minutes = ?, consents_json = ?,
           constraints_json = ?, interests_json = ?, notification_prefs_json = ?, updated_at = ? WHERE user_id = ?`,
        [
          parsed.data.displayName ?? null,
          timezone,
          dailyMinutes,
          JSON.stringify(consents),
          JSON.stringify({
            constraints: parsed.data.constraintsText,
            opportunities: parsed.data.opportunitiesText,
            limitations,
            excludedExerciseIds,
          }),
          JSON.stringify(parsed.data.interests),
          JSON.stringify(nextPrefs),
          now,
          auth.id,
        ],
      );

      for (const direction of directions) {
        const rating = parsed.data.selfRatings[direction.id as keyof typeof parsed.data.selfRatings];
        const selfGoal = direction.id === priorities[0] ? parsed.data.primaryGoal : null;
        run(
          ctx.db,
          `INSERT INTO direction_profiles (user_id, direction_id, priority, self_rating, self_goal, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(user_id, direction_id) DO UPDATE SET
             priority = excluded.priority, self_rating = excluded.self_rating,
             self_goal = COALESCE(excluded.self_goal, direction_profiles.self_goal), updated_at = excluded.updated_at`,
          [auth.id, direction.id, priorities.includes(direction.id as typeof priorities[number]) ? priorities.indexOf(direction.id as typeof priorities[number]) + 1 : 0, rating, selfGoal, now],
        );
        const metricId = selfMetricByDirection.get(direction.id)!;
        if (rating !== null) {
          run(
            ctx.db,
            `INSERT INTO measurements (id, user_id, metric_id, value, measured_at, note, source, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'onboarding', ?)`,
            [newId(), auth.id, metricId, rating, now, 'Исходная самооценка из первичного обследования', now],
          );
        }
      }

      run(
        ctx.db,
        `INSERT INTO goals (id, user_id, direction_id, title, description, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
        [
          goalId,
          auth.id,
          priorities[0],
          parsed.data.primaryGoal,
          'Цель создана из первичного обследования; её можно уточнить или заменить.',
          now,
          now,
        ],
      );
    });

    const programResult = generateProgram(ctx.db, auth.id, {
      budgetMinutes: dailyMinutes,
      priorities,
      startDate: today,
      effectiveFrom: today,
      changeReason: 'Первичное обследование',
      createdBy: 'onboarding',
    });
    ensureTaskInstances(ctx.db, auth.id, { throughDays: 14 });
    markOnboardingComplete(ctx.db, auth.id);

    run(
      ctx.db,
      `INSERT OR IGNORE INTO notifications (id, user_id, type, title, body, link, dedupe_key, created_at)
       VALUES (?, ?, 'system', ?, ?, '/app/program', ?, ?)`,
      [
        newId(),
        auth.id,
        'Программа готова',
        'Персональная программа на 90 дней собрана из каталога. Задания уже в календаре.',
        `onboarding:${auth.id}`,
        nowIso(),
      ],
    );
    writeAudit(ctx.db, auth.id, 'onboarding.complete', 'program', programResult.program.id, {
      budgetMinutes: dailyMinutes,
      priorities,
      programVersion: programResult.version.version,
      limitations,
      excludedExerciseIds,
    });
    return reply.code(201).send({
      completed: true,
      programId: programResult.program.id,
      programVersionId: programResult.version.id,
      programVersion: programResult.version.version,
      tasksCreated: programResult.tasksCreated,
      limitations,
      excludedExerciseIds,
      blockedDirections: programResult.content.blockedDirections ?? [],
      dayPlanItems: programResult.content.weeks[0]?.days.find((day) => day.weekday === new Date(`${today}T00:00:00Z`).getUTCDay())?.items.length ?? 0,
      startDate: programResult.program.start_date,
      endDate: programResult.program.end_date,
    });
  });
}
