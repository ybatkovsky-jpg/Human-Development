import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';
import { signSessionToken } from '../src/server/auth.js';
import { all, get, openDatabase, run, type Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import {
  ensureTaskInstances,
  generateProgram,
  replanProgramWithConstraints,
  versionEffectiveOn,
} from '../src/server/services/program.js';
import {
  acceptRecommendation,
  evaluateAdaptationSuggestion,
  maybeCreateAdaptationSuggestion,
} from '../src/server/services/adaptation.js';
import { insertMeasurement, normalizeMeasuredAt } from '../src/server/routes/measurements.js';
import { acceptPrivacy, upsertDevUser } from '../src/server/services/users.js';
import { addDays, localDate, newId, nowIso, zonedDateTimeToUtc } from '../src/server/utils.js';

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
  telegramBotUsername: 'h2_ux_08_test_bot',
  telegramWebhookSecret: 'h2-ux-08-webhook-secret',
  sessionSecret: 'h2-ux-08-test-secret-0000000000000000000000000000000000000000000',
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

function uniqueKey(prefix: string): string {
  return `h2-ux-08-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function setupUser(
  db: Db,
  keyPrefix: string,
  options: { timeZone?: string; startDate?: string; now?: Date; dailyMinutes?: number } = {},
): { userId: string; today: string; now: Date } {
  const user = upsertDevUser(db, uniqueKey(keyPrefix), 'H2 UX 08');
  acceptPrivacy(db, user.user.id, 'test');
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? 'UTC';
  const today = options.startDate ?? localDate(now, timeZone);
  run(
    db,
    "UPDATE profiles SET timezone = ?, daily_minutes = ?, onboarding_completed_at = ?, constraints_json = ? WHERE user_id = ?",
    [timeZone, options.dailyMinutes ?? 90, nowIso(), JSON.stringify({ limitations: ['none'], excludedExerciseIds: [] }), user.user.id],
  );
  generateProgram(db, user.user.id, {
    budgetMinutes: 30,
    priorities: ['intellectual', 'physical'],
    startDate: today,
    effectiveFrom: today,
    changeReason: 'H2-UX-08 seed',
  });
  ensureTaskInstances(db, user.user.id, { throughDays: 14, now });
  return { userId: user.user.id, today, now };
}

function completePastTasks(db: Db, userId: string, today: string, count = 10): Array<{ id: string }> {
  const rows = all<{ id: string }>(
    db,
    "SELECT id FROM task_instances WHERE user_id = ? AND status = 'scheduled' ORDER BY due_date LIMIT ?",
    [userId, count],
  );
  rows.forEach((row, index) => {
    run(db, 'UPDATE task_instances SET due_date = ?, status = ?, progress = ?, completed_at = ? WHERE id = ?', [
      addDays(today, -count + index),
      'completed',
      100,
      nowIso(),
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

function insertSafeDays(db: Db, userId: string, days: Array<{ date: string; time: string }>): void {
  for (const day of days) {
    const iso = `${day.date}T${day.time}.000Z`;
    insertRawMeasurement(db, userId, 'P-SLEEP-HOURS', 7.5, iso);
    insertRawMeasurement(db, userId, 'P-SLEEP-QUALITY', 8, iso);
    insertRawMeasurement(db, userId, 'S05', 3, iso);
  }
}

describe('H2-UX-08 service regressions', () => {
  it('R31: a limitations replan cannot lose the link to an accepted future increase; an adverse measurement still cancels it', () => {
    const db = freshDb();
    try {
      const { userId, today, now } = setupUser(db, 'r31');
      const rows = completePastTasks(db, userId, today, 10);
      expect(rows.length).toBe(10);
      run(
        db,
        `INSERT INTO task_results (id, user_id, task_instance_id, status, completed_minutes, difficulty, created_at)
         VALUES (?, ?, ?, 'completed', 10, 3, ?)`,
        [newId(), userId, rows[0].id, nowIso()],
      );
      insertSafeDays(db, userId, [
        // Three previous calendar days: independent of the current time of day.
        { date: addDays(today, -1), time: '09:00:00' },
        { date: addDays(today, -2), time: '09:00:00' },
        { date: addDays(today, -3), time: '09:00:00' },
      ]);

      const increase = maybeCreateAdaptationSuggestion(db, userId, now);
      expect(increase?.type).toBe('increase_challenge');
      const accepted = acceptRecommendation(db, userId, increase!.id);
      expect(accepted.recommendation.status).toBe('accepted');
      const afterAccept = get<{ id: string }>(db, "SELECT id FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?) ORDER BY version DESC LIMIT 1", [userId])!;
      expect(JSON.parse(get<{ content_json: string }>(db, 'SELECT content_json FROM program_versions WHERE id = ?', [afterAccept.id])!.content_json).budgetMinutes).toBe(45);

      // A limitations replan authors the next version (created_by='user') but
      // keeps the accepted 45-minute budget.
      const replanned = replanProgramWithConstraints(db, userId, { limitations: ['no_public_exposure'], now });
      expect(replanned.version.version).toBe(3);
      expect(replanned.version.created_by).toBe('user');
      expect(replanned.content.budgetMinutes).toBe(45);
      const linked = JSON.parse(
        get<{ action_json: string }>(db, 'SELECT action_json FROM recommendations WHERE id = ?', [increase!.id])!.action_json,
      );
      expect(linked.createdProgramVersionId).toBe(replanned.version.id);

      insertMeasurement(db, {
        userId,
        metricId: 'S05',
        value: 9,
        measuredAt: now.toISOString(),
        source: 'test',
      });

      const latest = get<{ id: string; version: number; created_by: string; content_json: string; effective_from: string }>(
        db,
        'SELECT * FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?) ORDER BY version DESC LIMIT 1',
        [userId],
      )!;
      expect(latest.version).toBe(4);
      expect(latest.created_by).toBe('system');
      expect(latest.effective_from).toBe(addDays(today, 1));
      expect(JSON.parse(latest.content_json).budgetMinutes).toBe(30);
      expect(versionEffectiveOn(db, replanned.program.id, addDays(today, 1))?.id).toBe(latest.id);
      expect(get<{ status: string }>(db, 'SELECT status FROM recommendations WHERE id = ?', [increase!.id])?.status)
        .toBe('expired');

      const notification = get<{ title: string }>(
        db,
        'SELECT title FROM notifications WHERE user_id = ? AND dedupe_key = ?',
        [userId, `adaptation-paused:${replanned.version.id}`],
      );
      expect(notification?.title).toContain('приостановлено');
      const pending = all<{ type: string; action_json: string }>(
        db,
        "SELECT type, action_json FROM recommendations WHERE user_id = ? AND status = 'pending'",
        [userId],
      );
      expect(pending.length).toBe(1);
      expect(pending[0].type).toBe('recovery');
      expect(JSON.parse(pending[0].action_json).programVersionId).toBe(latest.id);
    } finally {
      db.close();
    }
  });

  it('R32: date-only measurements never receive a future timestamp at 08:00, 12:00 or 23:00 local time', () => {
    const date = '2026-06-15';
    for (const timeZone of ['Pacific/Kiritimati', 'Asia/Vladivostok', 'Etc/GMT+12']) {
      for (const hour of [8, 12, 23]) {
        const fixedNow = zonedDateTimeToUtc(date, { hour }, timeZone);
        const iso = normalizeMeasuredAt(date, timeZone, fixedNow);
        const label = `${timeZone} ${hour}:00`;
        expect(new Date(iso).getTime(), label).toBeLessThanOrEqual(fixedNow.getTime());
        expect(localDate(new Date(iso), timeZone), label).toBe(date);
        // Today's date-only input is stored as the deterministic start of the
        // local day: always in the past, never at a future noon, and the same
        // value for duplicate detection regardless of the current hour.
        expect(iso, label).toBe(zonedDateTimeToUtc(date, { hour: 0 }, timeZone).toISOString());
        expect(() => normalizeMeasuredAt(addDays(date, 1), timeZone, fixedNow), `${label} future date`).toThrow();
      }
    }
  });

  it('R32: an adverse date-only measurement recorded at 08:00 local time is counted immediately in all three timezones', () => {
    const date = '2026-06-15';
    for (const timeZone of ['Pacific/Kiritimati', 'Asia/Vladivostok', 'Etc/GMT+12']) {
      const db = freshDb();
      try {
        const fixedNow = zonedDateTimeToUtc(date, { hour: 8 }, timeZone);
        const { userId } = setupUser(db, 'r32-engine', { timeZone, startDate: date, now: fixedNow });
        const rows = completePastTasks(db, userId, date, 10);
        expect(rows.length).toBe(10);
        run(
          db,
          `INSERT INTO task_results (id, user_id, task_instance_id, status, completed_minutes, difficulty, created_at)
           VALUES (?, ?, ?, 'completed', 10, 3, ?)`,
          [newId(), userId, rows[0].id, nowIso()],
        );
        for (const offset of [0, 1, 2]) {
          const day = addDays(date, -offset);
          const at = zonedDateTimeToUtc(day, { hour: 6 }, timeZone).toISOString();
          for (const [metricId, value] of [
            ['P-SLEEP-HOURS', 7.5],
            ['P-SLEEP-QUALITY', 8],
            ['S05', 3],
          ] as const) {
            insertRawMeasurement(db, userId, metricId, value, at);
          }
        }
        const morningAdverse = normalizeMeasuredAt(date, timeZone, fixedNow);
        expect(new Date(morningAdverse).getTime(), timeZone).toBeLessThanOrEqual(fixedNow.getTime());
        insertRawMeasurement(db, userId, 'S05', 9, morningAdverse);

        const candidate = evaluateAdaptationSuggestion(db, userId, fixedNow);
        expect(candidate?.type, timeZone).toBe('recovery');
        expect((candidate?.explanation.adverseSignals as Record<string, boolean>).fatigue, timeZone).toBe(true);
        expect(candidate?.explanation.observationCounts, timeZone).toEqual({
          sleepDuration: 3,
          sleepQuality: 3,
          fatigue: 3,
        });
      } finally {
        db.close();
      }
    }
  });
});

describe('H2-UX-08 API regressions', () => {
  let app: FastifyInstance;
  let sequence = 0;

  async function newUser(prefix: string): Promise<{ headers: Record<string, string> }> {
    sequence += 1;
    const auth = await app.inject({
      method: 'POST',
      url: '/api/auth/dev',
      payload: {
        devKey: `h2-ux-08-api-${prefix}-${Date.now()}-${sequence}`.slice(0, 120),
        displayName: `H2 ${prefix}`,
        acceptPrivacy: true,
      },
    });
    expect(auth.statusCode, JSON.stringify(auth.json())).toBe(200);
    return { headers: { authorization: `Bearer ${auth.json().token}` } };
  }

  function onboardingPayload() {
    return {
      timezone: 'UTC',
      dailyMinutes: 60,
      primaryGoal: 'Проверить длительность заданий и приостановку',
      priorities: ['intellectual', 'physical'],
      selfRatings: noRatings,
      limitations: ['none'],
      excludedExerciseIds: [],
      constraintsText: '',
      opportunitiesText: '',
      interests: [],
      aiProcessingAllowed: false,
      telegramNotifications: false,
    };
  }

  beforeAll(async () => {
    app = await buildApp(baseOverrides, { skipScheduler: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('R34: paused items are excluded from the active day duration and reported separately', async () => {
    const { headers } = await newUser('paused-duration');
    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers,
      payload: onboardingPayload(),
    });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);
    const today = localDate(new Date(), 'UTC');

    const tasksResponse = await app.inject({
      method: 'GET',
      url: `/api/tasks?from=${today}&to=${today}`,
      headers,
    });
    expect(tasksResponse.statusCode, JSON.stringify(tasksResponse.json())).toBe(200);
    const tasks = tasksResponse.json().tasks as Array<{
      id: string;
      status: string;
      exercise: { id: string } | null;
    }>;
    const counts = new Map<string, number>();
    for (const task of tasks) {
      if (!task.exercise) continue;
      counts.set(task.exercise.id, (counts.get(task.exercise.id) ?? 0) + 1);
    }
    const target = tasks.find((task) => (
      task.status === 'scheduled' && task.exercise && counts.get(task.exercise.id) === 1
    ));
    expect(target).toBeTruthy();
    const cancelled = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${target!.id}/cancel`,
      headers,
    });
    expect(cancelled.statusCode, JSON.stringify(cancelled.json())).toBe(200);

    const program = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(program.statusCode, JSON.stringify(program.json())).toBe(200);
    const days = program.json().currentWeek.days as Array<{
      date: string;
      totalMinutes: number;
      plannedTotalMinutes: number;
      pausedMinutes: number;
      items: Array<{ exerciseId: string; minutes: number; paused: boolean }>;
    }>;
    const todayPlan = days.find((day) => day.date === today);
    expect(todayPlan).toBeTruthy();
    const pausedItem = todayPlan!.items.find((item) => item.exerciseId === target!.exercise!.id);
    expect(pausedItem?.paused).toBe(true);
    expect(todayPlan!.pausedMinutes).toBe(pausedItem!.minutes);
    expect(todayPlan!.pausedMinutes).toBeGreaterThan(0);
    expect(todayPlan!.plannedTotalMinutes).toBe(todayPlan!.items.reduce((sum, item) => sum + item.minutes, 0));
    expect(todayPlan!.totalMinutes).toBe(todayPlan!.plannedTotalMinutes - todayPlan!.pausedMinutes);
    expect(todayPlan!.totalMinutes).toBe(
      todayPlan!.items.filter((item) => !item.paused).reduce((sum, item) => sum + item.minutes, 0),
    );
  });
});

describe('H2-UX-08 budget API regression', () => {
  it('R33: the API exposes effective 60, latest planned 50 and post-replan 30 as three distinct values', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'h2-ux-08-budget-'));
    const databasePath = join(dir, 'budget.db');
    const secret = 'h2-ux-08-budget-secret-000000000000000000000000000000000000000000';
    const db = openDatabase(databasePath);
    let user: ReturnType<typeof upsertDevUser>;
    try {
      runMigrations(db, resolve(process.cwd(), 'migrations'));
      seedCatalog(db, resolve(process.cwd(), 'data'));
      user = upsertDevUser(db, uniqueKey('budget'), 'H2 Budget');
      acceptPrivacy(db, user.user.id, 'test');
      const now = new Date();
      const today = localDate(now, 'UTC');
      run(
        db,
        "UPDATE profiles SET timezone = 'UTC', daily_minutes = 30, onboarding_completed_at = ?, constraints_json = ? WHERE user_id = ?",
        [nowIso(), JSON.stringify({ limitations: ['none'], excludedExerciseIds: [] }), user.user.id],
      );
      generateProgram(db, user.user.id, {
        budgetMinutes: 60,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'R33 effective 60',
      });
      generateProgram(db, user.user.id, {
        budgetMinutes: 50,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: addDays(today, 1),
        changeReason: 'R33 pending 50',
        createdBy: 'adaptation',
      });
    } finally {
      db.close();
    }

    const app = await buildApp({ ...baseOverrides, databasePath, sessionSecret: secret }, { skipScheduler: true });
    try {
      const token = await signSessionToken(user!.user.id, secret, { sessionVersion: 0, telegramUserId: null });
      const response = await app.inject({
        method: 'GET',
        url: '/api/program',
        headers: { authorization: `Bearer ${token}` },
      });
      expect(response.statusCode, JSON.stringify(response.json())).toBe(200);
      const body = response.json();
      expect(body.budgetMinutes).toBe(60);
      expect(body.pendingVersion?.version).toBe(2);
      expect(body.pendingVersion?.budgetMinutes).toBe(50);
      expect(body.plannedBudgetMinutes).toBe(30);
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
