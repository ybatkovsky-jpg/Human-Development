import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';
import { loadConfig } from '../src/server/config.js';
import { createTestTelegramInitData } from '../src/server/auth.js';
import { all, get, openDatabase, run } from '../src/server/db/client.js';
import type { Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import {
  ensureTaskInstances,
  generateProgram,
  parseProgramContent,
  replanProgramWithConstraints,
} from '../src/server/services/program.js';
import {
  acceptRecommendation,
  maybeCreateAdaptationSuggestion,
} from '../src/server/services/adaptation.js';
import { insertMeasurement } from '../src/server/routes/measurements.js';
import { acceptPrivacy, getProfileByUserId, upsertDevUser } from '../src/server/services/users.js';
import { aiRecipientKey } from '../src/server/services/ai-recipient.js';
import { AI_CONSENT_VERSION } from '../src/shared/legal.js';
import { aiConsentIsCurrent } from '../src/shared/ai-consent.js';
import { EXERCISE_REQUIREMENTS } from '../src/shared/exercise-requirements.js';
import { addDays, localDate, newId, nowIso } from '../src/server/utils.js';

const noRatings = {
  physical: null,
  intellectual: null,
  psychological: null,
  moral: null,
  social: null,
  creative: null,
  practical: null,
};

const baseOverrides = {
  nodeEnv: 'test',
  databasePath: ':memory:',
  migrationsDir: resolve(process.cwd(), 'migrations'),
  seedDir: resolve(process.cwd(), 'data'),
  webDistDir: resolve(process.cwd(), 'dist', 'web'),
  allowDevAuth: true,
  rateLimitDisabled: true,
  schedulerEnabled: false,
  telegramBotUsername: 'h2_ux_06_test_bot',
  telegramWebhookSecret: 'h2-ux-06-webhook-secret',
  sessionSecret: 'h2-ux-06-test-secret-0000000000000000000000000000000000000000000',
  aiProvider: 'none' as const,
  aiBaseUrl: '',
  aiModel: '',
  aiApiKey: '',
};

function freshDb(): Db {
  const db = openDatabase(':memory:');
  runMigrations(db, resolve(process.cwd(), 'migrations'));
  seedCatalog(db, resolve(process.cwd(), 'data'));
  return db;
}

function createUser(
  db: Db,
  keyPrefix: string,
  dailyMinutes: number,
): { userId: string; today: string; now: Date } {
  const user = upsertDevUser(db, `h2-ux-06-${keyPrefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`, 'H2 UX 06');
  acceptPrivacy(db, user.user.id, 'test');
  const now = new Date();
  const today = localDate(now, 'UTC');
  run(
    db,
    "UPDATE profiles SET timezone = 'UTC', daily_minutes = ?, onboarding_completed_at = ?, constraints_json = ? WHERE user_id = ?",
    [dailyMinutes, nowIso(), JSON.stringify({ limitations: ['none'], excludedExerciseIds: [] }), user.user.id],
  );
  return { userId: user.user.id, today, now };
}

function moveInstancesToPast(
  db: Db,
  userId: string,
  count: number,
  today: string,
  status: 'scheduled' | 'completed' = 'scheduled',
): Array<{ id: string }> {
  const rows = all<{ id: string }>(
    db,
    "SELECT id FROM task_instances WHERE user_id = ? AND status = 'scheduled' ORDER BY due_date LIMIT ?",
    [userId, count],
  );
  rows.forEach((row, index) => {
    run(db, 'UPDATE task_instances SET due_date = ?, status = ?, progress = ?, completed_at = ? WHERE id = ?', [
      addDays(today, -count + index),
      status,
      status === 'completed' ? 100 : 0,
      status === 'completed' ? nowIso() : null,
      row.id,
    ]);
  });
  return rows;
}

function insertRawMeasurement(db: Db, userId: string, metricId: string, value: number, measuredAt: string): void {
  run(
    db,
    `INSERT INTO measurements (id, user_id, metric_id, value, measured_at, source, created_at)
     VALUES (?, ?, ?, ?, ?, 'test', ?)`,
    [newId(), userId, metricId, value, measuredAt, nowIso()],
  );
}

function insertSafeObservations(db: Db, userId: string, now: Date, dayOffsets: number[]): void {
  for (const offset of dayOffsets) {
    const measuredAt = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000).toISOString();
    insertRawMeasurement(db, userId, 'P-SLEEP-HOURS', 7.5, measuredAt);
    insertRawMeasurement(db, userId, 'P-SLEEP-QUALITY', 8, measuredAt);
    insertRawMeasurement(db, userId, 'S05', 3, measuredAt);
  }
}

function seedIncreaseReadyUser(db: Db, keyPrefix: string): { userId: string; today: string; now: Date; taskInstanceId: string } {
  const { userId, today, now } = createUser(db, keyPrefix, 90);
  generateProgram(db, userId, {
    budgetMinutes: 30,
    priorities: ['intellectual', 'physical'],
    startDate: today,
    effectiveFrom: today,
    changeReason: 'H2-UX-06 adaptation test seed',
  });
  ensureTaskInstances(db, userId, { throughDays: 14, now });
  const rows = moveInstancesToPast(db, userId, 10, today, 'completed');
  expect(rows.length).toBe(10);
  run(
    db,
    `INSERT INTO task_results (id, user_id, task_instance_id, status, completed_minutes, difficulty, created_at)
     VALUES (?, ?, ?, 'completed', 10, 3, ?)`,
    [newId(), userId, rows[0].id, nowIso()],
  );
  insertSafeObservations(db, userId, now, [0, 1, 2]);
  return { userId, today, now, taskInstanceId: rows[0].id };
}

describe('H2-UX-06 service regressions', () => {
  it('R14: changing limitations does not restore a budget reduced by an accepted adaptation', () => {
    const db = freshDb();
    try {
      const { userId, today, now } = createUser(db, 'r14', 60);
      generateProgram(db, userId, {
        budgetMinutes: 60,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'R14 seed',
      });
      ensureTaskInstances(db, userId, { throughDays: 14, now });
      moveInstancesToPast(db, userId, 5, today, 'scheduled');

      const recommendation = maybeCreateAdaptationSuggestion(db, userId, now);
      expect(recommendation?.type).toBe('reduce_load');
      expect(JSON.parse(recommendation!.action_json).budgetMinutes).toBe(50);
      expect(getProfileByUserId(db, userId)!.daily_minutes).toBe(60);

      const accepted = acceptRecommendation(db, userId, recommendation!.id);
      expect(accepted.recommendation.status).toBe('accepted');
      expect(accepted.programVersionId).toBeTruthy();
      const adapted = get<{ content_json: string }>(
        db,
        'SELECT content_json FROM program_versions WHERE id = ?',
        [accepted.programVersionId],
      )!;
      expect(JSON.parse(adapted.content_json).budgetMinutes).toBe(50);

      const replanned = replanProgramWithConstraints(db, userId, {
        limitations: ['no_public_exposure'],
        now,
      });
      expect(replanned.version.version).toBe(3);
      expect(replanned.content.budgetMinutes).toBe(50);
      expect(JSON.parse(replanned.version.content_json).budgetMinutes).toBe(50);
      expect(getProfileByUserId(db, userId)!.daily_minutes).toBe(60);
    } finally {
      db.close();
    }
  });

  it('R16: a pending load increase is rejected with RECOMMENDATION_STALE after new adverse data', () => {
    const db = freshDb();
    try {
      const { userId, now } = seedIncreaseReadyUser(db, 'r16-stale');
      const recommendation = maybeCreateAdaptationSuggestion(db, userId, now);
      expect(recommendation?.type).toBe('increase_challenge');
      const action = JSON.parse(recommendation!.action_json);
      expect(action.programVersionId).toBeTruthy();
      expect(action.programVersion).toBe(1);
      const explanation = JSON.parse(recommendation!.explanation);
      expect(explanation.observationCounts).toEqual({ sleepDuration: 3, sleepQuality: 3, fatigue: 3 });

      // Adverse data arrives directly (isolating acceptance-time re-evaluation).
      insertRawMeasurement(db, userId, 'S05', 10, new Date(now.getTime() + 1000).toISOString());

      let thrown: any = null;
      try {
        acceptRecommendation(db, userId, recommendation!.id);
      } catch (error) {
        thrown = error;
      }
      expect(thrown?.code).toBe('RECOMMENDATION_STALE');
      expect(thrown?.statusCode).toBe(409);
      expect(get<{ status: string }>(db, 'SELECT status FROM recommendations WHERE id = ?', [recommendation!.id])?.status)
        .toBe('expired');
      // The old recommendation must not have created a new program version.
      expect(get<{ count: number }>(
        db,
        'SELECT COUNT(*) AS count FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?)',
        [userId],
      )!.count).toBe(1);
    } finally {
      db.close();
    }
  });

  it('R16: a newly recorded adverse measurement immediately expires a pending increase', () => {
    const db = freshDb();
    try {
      const { userId, now } = seedIncreaseReadyUser(db, 'r16-expire');
      const recommendation = maybeCreateAdaptationSuggestion(db, userId, now);
      expect(recommendation?.type).toBe('increase_challenge');

      insertMeasurement(db, {
        userId,
        metricId: 'X04',
        valueText: 'Нежелательное событие: головокружение после практики',
        measuredAt: new Date(now.getTime() + 1000).toISOString(),
        source: 'test',
      });
      expect(get<{ status: string }>(db, 'SELECT status FROM recommendations WHERE id = ?', [recommendation!.id])?.status)
        .toBe('expired');
      let thrown: any = null;
      try {
        acceptRecommendation(db, userId, recommendation!.id);
      } catch (error) {
        thrown = error;
      }
      expect(thrown?.code).toBe('RECOMMENDATION_ALREADY_DECIDED');
      expect(get<{ count: number }>(
        db,
        'SELECT COUNT(*) AS count FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?)',
        [userId],
      )!.count).toBe(1);
    } finally {
      db.close();
    }
  });

  it('R17: adaptation counts distinct local days and ignores same-day duplicates and future data', () => {
    const db = freshDb();
    try {
      const { userId, today, now } = createUser(db, 'r17-days', 90);
      generateProgram(db, userId, {
        budgetMinutes: 30,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'R17 seed',
      });
      ensureTaskInstances(db, userId, { throughDays: 14, now });
      const rows = moveInstancesToPast(db, userId, 10, today, 'completed');
      run(
        db,
        `INSERT INTO task_results (id, user_id, task_instance_id, status, completed_minutes, difficulty, created_at)
         VALUES (?, ?, ?, 'completed', 10, 3, ?)`,
        [newId(), userId, rows[0].id, nowIso()],
      );

      // Three rows per metric on ONE local day, plus rows dated in the future.
      for (let index = 0; index < 3; index += 1) {
        const sameDay = new Date(now.getTime() - index * 60 * 1000).toISOString();
        insertRawMeasurement(db, userId, 'P-SLEEP-HOURS', 7.5, sameDay);
        insertRawMeasurement(db, userId, 'P-SLEEP-QUALITY', 8, sameDay);
        insertRawMeasurement(db, userId, 'S05', 3, sameDay);
        // Future local days must not be counted as observations.
        const futureDay = `${addDays(today, index + 1)}T10:00:00.000Z`;
        insertRawMeasurement(db, userId, 'P-SLEEP-HOURS', 7.5, futureDay);
        insertRawMeasurement(db, userId, 'P-SLEEP-QUALITY', 8, futureDay);
        insertRawMeasurement(db, userId, 'S05', 3, futureDay);
      }
      expect(maybeCreateAdaptationSuggestion(db, userId, now)).toBeNull();

      // Two more distinct past days make three days per metric.
      insertSafeObservations(db, userId, now, [1, 2]);
      const recommendation = maybeCreateAdaptationSuggestion(db, userId, now);
      expect(recommendation?.type).toBe('increase_challenge');
      expect(JSON.parse(recommendation!.explanation).observationCounts).toEqual({
        sleepDuration: 3,
        sleepQuality: 3,
        fatigue: 3,
      });
    } finally {
      db.close();
    }
  });

  it('R17: a recent adverse day blocks load increase even when the weekly average looks acceptable', () => {
    const db = freshDb();
    try {
      const { userId, now } = seedIncreaseReadyUser(db, 'r17-adverse');
      // Safe observations on days -0, -1, -2 (7.5 h, 8/10, 3/10).
      // Today gets a very low fatigue value after a bad night: the average may
      // still be moderate, but the recent adverse day must block increase.
      insertRawMeasurement(db, userId, 'P-SLEEP-HOURS', 3, new Date(now.getTime() + 1000).toISOString());
      insertRawMeasurement(db, userId, 'S05', 1, new Date(now.getTime() + 2000).toISOString());
      const recommendation = maybeCreateAdaptationSuggestion(db, userId, now);
      expect(recommendation).not.toBeNull();
      expect(recommendation!.type).toBe('recovery');
      expect(JSON.parse(recommendation!.explanation).adverseSignals.sleepDuration).toBe(true);
    } finally {
      db.close();
    }
  });

  it('R20: a generation failure during replan rolls back limitations, tasks and versions atomically', () => {
    const db = freshDb();
    try {
      const { userId, today, now } = createUser(db, 'r20', 30);
      generateProgram(db, userId, {
        budgetMinutes: 30,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'R20 seed',
      });
      ensureTaskInstances(db, userId, { throughDays: 14, now });

      const beforeProfile = getProfileByUserId(db, userId)!;
      const beforeConstraints = beforeProfile.constraints_json;
      const beforeVersions = get<{ count: number }>(
        db,
        'SELECT COUNT(*) AS count FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?)',
        [userId],
      )!.count;
      const beforeInstances = all<{ id: string; status: string }>(
        db,
        'SELECT id, status FROM task_instances WHERE user_id = ? ORDER BY id',
        [userId],
      );
      const scheduledBefore = beforeInstances.filter((row) => row.status === 'scheduled').length;
      expect(scheduledBefore).toBeGreaterThan(0);

      db.exec(
        `CREATE TRIGGER fail_program_version_insert BEFORE INSERT ON program_versions
         BEGIN SELECT RAISE(ABORT, 'simulated generation failure'); END;`,
      );
      let thrown: any = null;
      try {
        replanProgramWithConstraints(db, userId, { limitations: ['physical_restriction'], now });
      } catch (error) {
        thrown = error;
      }
      expect(String(thrown?.message ?? thrown)).toContain('simulated generation failure');

      expect(getProfileByUserId(db, userId)!.constraints_json).toBe(beforeConstraints);
      expect(get<{ count: number }>(
        db,
        'SELECT COUNT(*) AS count FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?)',
        [userId],
      )!.count).toBe(beforeVersions);
      expect(all<{ id: string; status: string }>(
        db,
        'SELECT id, status FROM task_instances WHERE user_id = ? ORDER BY id',
        [userId],
      )).toEqual(beforeInstances);
      expect(get<{ count: number }>(
        db,
        "SELECT COUNT(*) AS count FROM recommendations WHERE user_id = ? AND status = 'expired'",
        [userId],
      )!.count).toBe(0);

      db.exec('DROP TRIGGER fail_program_version_insert;');
      const after = replanProgramWithConstraints(db, userId, { limitations: ['physical_restriction'], now });
      expect(after.version.version).toBe(2);
    } finally {
      db.close();
    }
  });

  it('R21: the 90-day program ends with a six-day week and creates nothing on day 91', () => {
    const db = freshDb();
    try {
      const { userId, today, now } = createUser(db, 'r21', 30);
      const generated = generateProgram(db, userId, {
        budgetMinutes: 30,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'R21 seed',
      });
      const content = parseProgramContent(generated.version);
      expect(content.weeks.length).toBe(13);
      expect(content.weeks.slice(0, 12).every((week) => week.days.length === 7)).toBe(true);
      expect(content.weeks[12].days.length).toBe(6);
      expect(content.weeks.reduce((sum, week) => sum + week.days.length, 0)).toBe(90);

      const lastWeekStart = addDays(today, 84);
      const expectedWeekdays = Array.from({ length: 6 }, (_, offset) => (
        new Date(`${addDays(lastWeekStart, offset)}T00:00:00Z`).getUTCDay()
      )).sort((a, b) => a - b);
      expect(content.weeks[12].days.map((day) => day.weekday).sort((a, b) => a - b)).toEqual(expectedWeekdays);

      ensureTaskInstances(db, userId, { throughDays: 200, now });
      const maxDate = get<{ maxDate: string | null }>(
        db,
        'SELECT MAX(due_date) AS maxDate FROM task_instances WHERE user_id = ?',
        [userId],
      )!.maxDate;
      expect(maxDate).toBe(addDays(today, 89));
      expect(get<{ count: number }>(
        db,
        'SELECT COUNT(*) AS count FROM task_instances WHERE user_id = ? AND due_date = ?',
        [userId, addDays(today, 90)],
      )!.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('R18: client consent helper rejects a recipient or version change', () => {
    const statusB = { configured: true, recipientKey: 'recipient-b' };
    expect(aiConsentIsCurrent({ allowed: true, recipient: 'recipient-a', version: AI_CONSENT_VERSION }, statusB)).toBe(false);
    expect(aiConsentIsCurrent({ allowed: true, recipient: 'recipient-b', version: 'old-version' }, statusB)).toBe(false);
    expect(aiConsentIsCurrent({ allowed: true, recipient: 'recipient-b', version: AI_CONSENT_VERSION }, statusB)).toBe(true);
    expect(aiConsentIsCurrent({ allowed: false, recipient: 'recipient-b', version: AI_CONSENT_VERSION }, statusB)).toBe(false);
    expect(aiConsentIsCurrent(
      { allowed: true, recipient: 'recipient-b', version: AI_CONSENT_VERSION },
      { configured: false, recipientKey: null },
    )).toBe(false);
  });
});

describe('H2-UX-06 API regressions', () => {
  let app: FastifyInstance;
  let sequence = 0;

  async function newUser(
    prefix: string,
    target: FastifyInstance = app,
  ): Promise<{ token: string; headers: Record<string, string>; devKey: string }> {
    sequence += 1;
    const devKey = `h2-ux-06-api-${prefix}-${Date.now()}-${sequence}`.slice(0, 120);
    const auth = await target.inject({
      method: 'POST',
      url: '/api/auth/dev',
      payload: { devKey, displayName: `H2 ${prefix}`, acceptPrivacy: true },
    });
    expect(auth.statusCode, JSON.stringify(auth.json())).toBe(200);
    const token = auth.json().token as string;
    return { token, headers: { authorization: `Bearer ${token}` }, devKey };
  }

  function onboardingPayload(overrides: Record<string, unknown> = {}) {
    return {
      timezone: 'UTC',
      dailyMinutes: 60,
      primaryGoal: 'Проверить согласованность состояния и безопасность',
      priorities: ['intellectual', 'physical'],
      selfRatings: noRatings,
      limitations: ['none'],
      excludedExerciseIds: [],
      constraintsText: '',
      opportunitiesText: '',
      interests: [],
      aiProcessingAllowed: false,
      telegramNotifications: false,
      ...overrides,
    };
  }

  async function onboard(
    headers: Record<string, string>,
    overrides: Record<string, unknown> = {},
    target: FastifyInstance = app,
  ): Promise<void> {
    const response = await target.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers,
      payload: onboardingPayload(overrides),
    });
    expect(response.statusCode, JSON.stringify(response.json())).toBe(201);
  }

  beforeAll(async () => {
    app = await buildApp(
      { ...baseOverrides, telegramBotToken: 'h2-ux-06-bot-token' },
      { skipScheduler: true },
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('R15: repeating a previously completed physical exercise is blocked after a new limitation', async () => {
    const { headers } = await newUser('repeat');
    await onboard(headers);
    const today = localDate(new Date(), 'UTC');
    const tasksResponse = await app.inject({
      method: 'GET',
      url: `/api/tasks?from=${today}&to=${addDays(today, 6)}`,
      headers,
    });
    expect(tasksResponse.statusCode, JSON.stringify(tasksResponse.json())).toBe(200);
    const physicalTask = tasksResponse.json().tasks.find((task: any) => (
      task.exercise
      && task.direction?.id === 'physical'
      && EXERCISE_REQUIREMENTS[task.exercise.id]?.physicalLoad
    ));
    expect(physicalTask).toBeTruthy();

    const complete = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${physicalTask.id}/complete`,
      headers,
      payload: { status: 'completed' },
    });
    expect(complete.statusCode, JSON.stringify(complete.json())).toBe(200);
    expect(complete.json().task.status).toBe('completed');

    const replan = await app.inject({
      method: 'POST',
      url: '/api/program/replan',
      headers,
      payload: { confirm: true, limitations: ['physical_restriction'] },
    });
    expect(replan.statusCode, JSON.stringify(replan.json())).toBe(200);

    const repeat = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${physicalTask.id}/repeat`,
      headers,
      payload: {},
    });
    expect(repeat.statusCode, JSON.stringify(repeat.json())).toBe(409);
    expect(repeat.json().error.code).toBe('LIMITATION_BLOCKS_TASK');

    const history = await app.inject({
      method: 'GET',
      url: `/api/tasks/instances/${physicalTask.id}`,
      headers,
    });
    expect(history.statusCode, JSON.stringify(history.json())).toBe(200);
    expect(history.json().task.status).toBe('completed');
  });

  it('R17: measurement API enforces ranges, text-only rules, future dates and duplicates', async () => {
    const { headers } = await newUser('measure');
    await onboard(headers);
    const today = localDate(new Date(), 'UTC');

    const outOfRange = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', value: 25, measuredAt: today },
    });
    expect(outOfRange.statusCode).toBe(400);
    expect(outOfRange.json().error.code).toBe('MEASUREMENT_OUT_OF_RANGE');

    const negative = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'S05', value: -1, measuredAt: today },
    });
    expect(negative.statusCode).toBe(400);
    expect(negative.json().error.code).toBe('MEASUREMENT_OUT_OF_RANGE');

    const textOnly = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'X04', value: 5, measuredAt: today },
    });
    expect(textOnly.statusCode).toBe(400);
    expect(textOnly.json().error.code).toBe('METRIC_TEXT_ONLY');

    const numericRequired = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', valueText: 'семь', measuredAt: today },
    });
    expect(numericRequired.statusCode).toBe(400);
    expect(numericRequired.json().error.code).toBe('MEASUREMENT_NUMERIC_REQUIRED');

    const futureDate = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', value: 7, measuredAt: addDays(today, 1) },
    });
    expect(futureDate.statusCode).toBe(400);
    expect(futureDate.json().error.code).toBe('FUTURE_MEASUREMENT');

    const futureTimestamp = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', value: 7, measuredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() },
    });
    expect(futureTimestamp.statusCode).toBe(400);
    expect(futureTimestamp.json().error.code).toBe('FUTURE_MEASUREMENT');

    const ok = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', value: 7, measuredAt: today },
    });
    expect(ok.statusCode, JSON.stringify(ok.json())).toBe(201);

    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', value: 7, measuredAt: today },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json().error.code).toBe('DUPLICATE_MEASUREMENT');

    const differentValue = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'P-SLEEP-HOURS', value: 8, measuredAt: today },
    });
    expect(differentValue.statusCode, JSON.stringify(differentValue.json())).toBe(201);

    const textOk = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers,
      payload: { metricId: 'X04', valueText: 'После практики было головокружение', measuredAt: today },
    });
    expect(textOk.statusCode, JSON.stringify(textOk.json())).toBe(201);
  });

  it('R18: onboarding rejects an AI consent that was given for another recipient or version', async () => {
    const aiOverrides = {
      ...baseOverrides,
      telegramBotToken: '',
      aiProvider: 'openai' as const,
      aiBaseUrl: 'http://127.0.0.1:9/v1',
      aiModel: 'h2-ux-06-model',
      aiApiKey: 'h2-ux-06-test-key',
    };
    const aiApp = await buildApp(aiOverrides, { skipScheduler: true });
    try {
      const config = loadConfig(aiOverrides);
      const { headers } = await newUser('ai-consent', aiApp);
      const correctRecipient = aiRecipientKey(config);

      const staleRecipient = await aiApp.inject({
        method: 'POST',
        url: '/api/onboarding',
        headers,
        payload: onboardingPayload({
          aiProcessingAllowed: true,
          aiConsentRecipient: 'recipient-key-of-previous-provider',
          aiConsentVersion: AI_CONSENT_VERSION,
        }),
      });
      expect(staleRecipient.statusCode).toBe(400);
      expect(staleRecipient.json().error.code).toBe('AI_CONSENT_RECIPIENT_CHANGED');

      const staleVersion = await aiApp.inject({
        method: 'POST',
        url: '/api/onboarding',
        headers,
        payload: onboardingPayload({
          aiProcessingAllowed: true,
          aiConsentRecipient: correctRecipient,
          aiConsentVersion: 'old-consent-version',
        }),
      });
      expect(staleVersion.statusCode).toBe(400);
      expect(staleVersion.json().error.code).toBe('AI_CONSENT_RECIPIENT_CHANGED');

      const missingRecipient = await aiApp.inject({
        method: 'POST',
        url: '/api/onboarding',
        headers,
        payload: onboardingPayload({ aiProcessingAllowed: true }),
      });
      expect(missingRecipient.statusCode).toBe(400);
      expect(missingRecipient.json().error.code).toBe('AI_CONSENT_RECIPIENT_CHANGED');

      await onboard(headers, {
        aiProcessingAllowed: true,
        aiConsentRecipient: correctRecipient,
        aiConsentVersion: AI_CONSENT_VERSION,
      }, aiApp);

      const status = await aiApp.inject({ method: 'GET', url: '/api/ai/status', headers });
      expect(status.statusCode, JSON.stringify(status.json())).toBe(200);
      expect(status.json().configured).toBe(true);
      expect(status.json().hasConsent).toBe(true);
      expect(status.json().recipientKey).toBe(correctRecipient);
      expect(status.json().endpointHost).toBe('127.0.0.1:9');
    } finally {
      await aiApp.close();
    }
  });

  it('R19: logout revokes previously issued server sessions even if a client keeps the token', async () => {
    const { headers, devKey } = await newUser('logout');
    const before = await app.inject({ method: 'GET', url: '/api/me', headers });
    expect(before.statusCode).toBe(200);

    const logout = await app.inject({ method: 'POST', url: '/api/auth/logout', headers, payload: {} });
    expect(logout.statusCode, JSON.stringify(logout.json())).toBe(200);

    const afterLogout = await app.inject({ method: 'GET', url: '/api/me', headers });
    expect(afterLogout.statusCode).toBe(401);
    expect(afterLogout.json().error.code).toBe('SESSION_REVOKED');

    const again = await app.inject({
      method: 'POST',
      url: '/api/auth/dev',
      payload: { devKey, displayName: 'H2 logout', acceptPrivacy: true },
    });
    expect(again.statusCode, JSON.stringify(again.json())).toBe(200);
    const freshHeaders = { authorization: `Bearer ${again.json().token}` };
    const freshMe = await app.inject({ method: 'GET', url: '/api/me', headers: freshHeaders });
    expect(freshMe.statusCode).toBe(200);

    const oldTokenStillRejected = await app.inject({ method: 'GET', url: '/api/me', headers });
    expect(oldTokenStillRejected.statusCode).toBe(401);
    expect(oldTokenStillRejected.json().error.code).toBe('SESSION_REVOKED');
  });

  it('R19: server verifies the current Telegram identity for every Telegram-issued session', async () => {
    const initA = createTestTelegramInitData('h2-ux-06-bot-token', { id: 880001, first_name: 'Alice', username: 'alice_h2' });
    const initB = createTestTelegramInitData('h2-ux-06-bot-token', { id: 880002, first_name: 'Bob', username: 'bob_h2' });
    const authA = await app.inject({
      method: 'POST',
      url: '/api/auth/telegram',
      payload: { initData: initA, acceptPrivacy: true },
    });
    expect(authA.statusCode, JSON.stringify(authA.json())).toBe(200);
    const tokenA = authA.json().token as string;

    const missing = await app.inject({
      method: 'GET',
      url: '/api/me',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(missing.statusCode).toBe(401);
    expect(missing.json().error.code).toBe('TELEGRAM_IDENTITY_REQUIRED');

    const mismatch = await app.inject({
      method: 'GET',
      url: '/api/me',
      headers: { authorization: `Bearer ${tokenA}`, 'x-telegram-init-data': initB },
    });
    expect(mismatch.statusCode).toBe(401);
    expect(mismatch.json().error.code).toBe('TELEGRAM_IDENTITY_MISMATCH');

    const ok = await app.inject({
      method: 'GET',
      url: '/api/me',
      headers: { authorization: `Bearer ${tokenA}`, 'x-telegram-init-data': initA },
    });
    expect(ok.statusCode, JSON.stringify(ok.json())).toBe(200);
    expect(ok.json().telegram.linked).toBe(true);
  });

  it('R22: /api/program shows the effective version and a separate pending version', async () => {
    const { headers } = await newUser('program');
    await onboard(headers);
    const today = localDate(new Date(), 'UTC');
    const tomorrow = addDays(today, 1);

    const before = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(before.statusCode, JSON.stringify(before.json())).toBe(200);
    expect(before.json().program.version).toBe(1);
    expect(before.json().pendingVersion).toBeNull();

    const replan = await app.inject({
      method: 'POST',
      url: '/api/program/replan',
      headers,
      payload: { confirm: true, limitations: ['mental_crisis'] },
    });
    expect(replan.statusCode, JSON.stringify(replan.json())).toBe(200);

    const current = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(current.statusCode, JSON.stringify(current.json())).toBe(200);
    expect(current.json().program.version).toBe(1);
    expect(current.json().program.viewDate).toBe(today);
    expect(current.json().pendingVersion?.version).toBe(2);
    expect(current.json().pendingVersion?.effectiveFrom).toBe(tomorrow);
    expect(current.json().blockedDirections.some((item: any) => item.directionId === 'psychological')).toBe(false);

    const future = await app.inject({ method: 'GET', url: `/api/program?date=${tomorrow}`, headers });
    expect(future.statusCode, JSON.stringify(future.json())).toBe(200);
    expect(future.json().program.version).toBe(2);
    expect(future.json().program.viewDate).toBe(tomorrow);
    expect(future.json().pendingVersion).toBeNull();
    expect(future.json().blockedDirections.some((item: any) => item.directionId === 'psychological')).toBe(true);
  });
});
