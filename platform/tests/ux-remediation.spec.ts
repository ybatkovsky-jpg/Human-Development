import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';
import { get, openDatabase, run, type Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import { getExercise, listExercises } from '../src/server/services/catalog.js';
import {
  buildProgramContent,
  ensureTaskInstances,
  generateProgram,
  parseProgramContent,
  replanProgramWithConstraints,
} from '../src/server/services/program.js';
import { acceptPrivacy, getProfileByUserId, upsertDevUser } from '../src/server/services/users.js';
import { addDays, localDate, newId, nowIso } from '../src/server/utils.js';
import { acceptRecommendation } from '../src/server/services/adaptation.js';
import { LIMITATION_CODES, limitationExclusionReason, type LimitationCode } from '../src/shared/constraints.js';
import { EXERCISE_REQUIREMENTS } from '../src/shared/exercise-requirements.js';

const noRatings = {
  physical: null,
  intellectual: null,
  psychological: null,
  moral: null,
  social: null,
  creative: null,
  practical: null,
};

const previewBase = {
  timezone: 'UTC',
  dailyMinutes: 60,
  priorities: ['physical', 'intellectual'],
  excludedExerciseIds: [],
};

let app: FastifyInstance;
let sequence = 0;

async function newUser(prefix: string): Promise<{ token: string; headers: Record<string, string> }> {
  sequence += 1;
  const auth = await app.inject({
    method: 'POST',
    url: '/api/auth/dev',
    payload: {
      devKey: `ux-remediation-${prefix}-${Date.now()}-${sequence}`.slice(0, 120),
      displayName: `UX ${prefix}`,
      acceptPrivacy: true,
    },
  });
  expect(auth.statusCode, JSON.stringify(auth.json())).toBe(200);
  const token = auth.json().token as string;
  return { token, headers: { authorization: `Bearer ${token}` } };
}

function onboardingPayload(overrides: Record<string, unknown> = {}) {
  return {
    timezone: 'UTC',
    dailyMinutes: 60,
    primaryGoal: 'Проверить безопасный подбор и честные данные',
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

beforeAll(async () => {
  app = await buildApp(
    {
      nodeEnv: 'test',
      databasePath: ':memory:',
      migrationsDir: resolve(process.cwd(), 'migrations'),
      seedDir: resolve(process.cwd(), 'data'),
      webDistDir: resolve(process.cwd(), 'dist', 'web'),
      allowDevAuth: true,
      rateLimitDisabled: true,
      schedulerEnabled: false,
      telegramBotToken: '',
      telegramBotUsername: '',
      telegramWebhookSecret: '',
      sessionSecret: 'ux-remediation-test-secret-0000000000000000000000000000000000000',
      aiProvider: 'none',
      aiBaseUrl: '',
      aiModel: '',
      aiApiKey: '',
    },
    { skipScheduler: true },
  );
});

afterAll(async () => {
  await app.close();
});

describe('H2-UX-04 safety and truthful-data regressions', () => {
  it('maps safety requirements to all 58 practices and filters every limitation combination for all 90 days', () => {
    const db: Db = openDatabase(':memory:');
    try {
      runMigrations(db, resolve(process.cwd(), 'migrations'));
      seedCatalog(db, resolve(process.cwd(), 'data'));
      const exercises = listExercises(db);
      expect(exercises.length).toBe(58);
      expect(Object.keys(EXERCISE_REQUIREMENTS).sort()).toEqual(exercises.map((exercise) => exercise.id).sort());
      for (const requirements of Object.values(EXERCISE_REQUIREMENTS)) {
        expect(Object.values(requirements).every((value) => typeof value === 'boolean')).toBe(true);
      }

      const codes = LIMITATION_CODES.filter((code): code is Exclude<LimitationCode, 'none'> => code !== 'none');
      const combinations: LimitationCode[][] = [[]];
      for (let mask = 1; mask < 2 ** codes.length; mask += 1) {
        combinations.push(codes.filter((_, index) => Boolean(mask & (1 << index))));
      }
      expect(combinations.length).toBe(128);

      for (const limitations of combinations) {
        for (const exercise of exercises) {
          const requirements = EXERCISE_REQUIREMENTS[exercise.id];
          const physicalBlocked = limitations.some((code) => (
            ['unclear_physical_safety', 'physical_restriction', 'acute_pain_or_illness'] as LimitationCode[]
          ).includes(code));
          const expectedExcluded = Boolean(
            limitations.length > 0 && (
              (physicalBlocked && requirements.physicalLoad)
              || (limitations.includes('mental_crisis') && requirements.psychologicalSensitivity)
              || (limitations.includes('no_social_contact') && (requirements.requiresOtherPerson || requirements.publicExposure))
              || (limitations.includes('no_public_exposure') && requirements.publicExposure)
              || (limitations.includes('no_outdoor_or_equipment') && (requirements.outdoorRequired || requirements.equipmentRequired))
            ),
          );
          expect(Boolean(limitationExclusionReason(exercise, limitations, [])), `${exercise.id}: ${limitations.join('+')}`).toBe(expectedExcluded);
        }
        if (limitations.length === 0) continue;
        const content = buildProgramContent(db, {
          userId: 'safety-matrix',
          budgetMinutes: 240,
          priorities: ['physical', 'intellectual', 'practical'],
          startDate: '2026-01-01',
          endDate: '2026-03-31',
          limitations,
        });
        expect(content.weeks.length).toBe(13);
        for (const week of content.weeks) {
          for (const day of week.days) {
            expect(day.totalMinutes).toBeLessThanOrEqual(240);
            for (const item of day.items) {
              expect(
                limitationExclusionReason({ id: item.exerciseId }, limitations, []),
                `assigned ${item.exerciseId} under ${limitations.join('+')}`,
              ).toBeNull();
              const exercise = getExercise(db, item.exerciseId)!;
              expect(item.minutes, `shortened protocol ${item.exerciseId}`).toBe(exercise.durationMin);
            }
          }
        }
      }
      expect(limitationExclusionReason({ id: 'UNKNOWN-001' }, ['none'], [])).not.toBeNull();
      const tiny = buildProgramContent(db, {
        userId: 'tiny-budget',
        budgetMinutes: 1,
        priorities: ['intellectual'],
        startDate: '2026-01-01',
        endDate: '2026-03-31',
        limitations: ['none'],
      });
      expect(tiny.weeks.flatMap((week) => week.days).every((day) => day.items.length === 0)).toBe(true);
    } finally {
      db.close();
    }
  });

  it('saves revised limitations, pauses affected scheduled tasks, preserves history and regenerates future weeks', () => {
    const db = openDatabase(':memory:');
    try {
      runMigrations(db, resolve(process.cwd(), 'migrations'));
      seedCatalog(db, resolve(process.cwd(), 'data'));
      const user = upsertDevUser(db, 'replan-safety-test-key-0001', 'Replan User');
      acceptPrivacy(db, user.user.id, 'test');
      const now = new Date();
      const today = localDate(now, 'UTC');
      run(
        db,
        "UPDATE profiles SET timezone = 'UTC', daily_minutes = 30, onboarding_completed_at = ?, constraints_json = ? WHERE user_id = ?",
        [nowIso(), JSON.stringify({ limitations: ['none'], excludedExerciseIds: [] }), user.user.id],
      );
      const initial = generateProgram(db, user.user.id, {
        budgetMinutes: 30,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'Replan test seed',
      });
      ensureTaskInstances(db, user.user.id, { throughDays: 7, now });
      const version = initial.version;
      const insertTask = (exerciseId: string, status: string) => {
        const taskId = newId();
        const instanceId = newId();
        run(
          db,
          `INSERT INTO tasks (
             id, user_id, program_version_id, direction_id, exercise_id, title, instructions, kind,
             duration_min, weekday, week_index, item_key, checklist_json, metadata_json, active, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, 'periodic', 5, ?, 0, ?, '[]', '{}', 1, ?)`,
          [
            taskId,
            user.user.id,
            version.id,
            exerciseId.startsWith('PSY') ? 'psychological' : 'intellectual',
            exerciseId,
            `Safety test ${exerciseId}`,
            'Test protocol',
            new Date(`${today}T00:00:00Z`).getUTCDay(),
            `replan-test:${exerciseId}`,
            nowIso(),
          ],
        );
        run(
          db,
          `INSERT INTO task_instances (id, task_id, user_id, due_date, status, progress, dedupe_key, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [instanceId, taskId, user.user.id, today, status, status === 'completed' ? 100 : 0, `replan-test:${exerciseId}:${today}`, nowIso(), nowIso()],
        );
        return instanceId;
      };
      const scheduled = insertTask('PSY-001', 'scheduled');
      const completed = insertTask('PSY-002', 'completed');

      const result = replanProgramWithConstraints(db, user.user.id, {
        limitations: ['mental_crisis'],
        now,
      });
      expect(result.version.version).toBe(2);
      expect(result.effectiveFrom).toBe(addDays(today, 1));
      expect(result.pausedTasks).toBeGreaterThanOrEqual(1);
      expect(get<{ status: string }>(db, 'SELECT status FROM task_instances WHERE id = ?', [scheduled])?.status).toBe('cancelled');
      expect(get<{ status: string }>(db, 'SELECT status FROM task_instances WHERE id = ?', [completed])?.status).toBe('completed');
      expect(JSON.parse(getProfileByUserId(db, user.user.id)!.constraints_json).limitations).toEqual(['mental_crisis']);
      const stored = parseProgramContent(result.version);
      expect(stored.weeks.length).toBe(13);
      for (const week of stored.weeks) {
        for (const day of week.days) {
          for (const item of day.items) {
            expect(limitationExclusionReason({ id: item.exerciseId }, ['mental_crisis'], [])).toBeNull();
          }
        }
      }

      const recommendationId = newId();
      run(
        db,
        `INSERT INTO recommendations (id, user_id, type, title, body, explanation, action_json, status, source, dedupe_key, created_at)
         VALUES (?, ?, 'reduce_load', 'Test reduction', 'Test body', '{}', ?, 'pending', 'test', ?, ?)`,
        [
          recommendationId,
          user.user.id,
          JSON.stringify({ type: 'reduce_load', budgetMinutes: 20 }),
          `replan-adaptation:${now.getTime()}`,
          nowIso(),
        ],
      );
      const accepted = acceptRecommendation(db, user.user.id, recommendationId);
      expect(accepted.programVersionId).toBeTruthy();
      const adaptedVersion = get<{ content_json: string }>(
        db,
        'SELECT content_json FROM program_versions WHERE id = ?',
        [accepted.programVersionId],
      )!;
      const adaptedContent = JSON.parse(adaptedVersion.content_json);
      for (const week of adaptedContent.weeks) {
        for (const day of week.days) {
          for (const item of day.items) {
            expect(limitationExclusionReason({ id: item.exerciseId }, ['mental_crisis'], [])).toBeNull();
          }
        }
      }
    } finally {
      db.close();
    }
  });

  it('requires an explicit limitation answer and refuses risky automatic assignment', async () => {
    const { headers } = await newUser('limits');
    for (const limitations of [[], undefined]) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/onboarding/preview',
        headers,
        payload: { ...previewBase, ...(limitations ? { limitations } : {}) },
      });
      expect(response.statusCode).toBe(400);
      expect(response.json().error.code).toBe('VALIDATION_ERROR');
    }

    const restricted = await app.inject({
      method: 'POST',
      url: '/api/onboarding/preview',
      headers,
      payload: { ...previewBase, limitations: ['unclear_physical_safety'] },
    });
    expect(restricted.statusCode, JSON.stringify(restricted.json())).toBe(200);
    expect(restricted.json().week.days.length).toBe(7);
    expect(restricted.json().blockedDirections.some((item: any) => item.directionId === 'physical')).toBe(true);
    expect(restricted.json().exercises.some((exercise: any) => exercise.directionId === 'physical')).toBe(false);

    const crisis = await app.inject({
      method: 'POST',
      url: '/api/onboarding/preview',
      headers,
      payload: { ...previewBase, limitations: ['mental_crisis'] },
    });
    expect(crisis.statusCode).toBe(200);
    expect(crisis.json().blockedDirections.some((item: any) => item.directionId === 'psychological')).toBe(true);
    expect(crisis.json().exercises.some((exercise: any) => exercise.directionId === 'psychological')).toBe(false);
  });

  it('supports preview exclusions and persists them into the generated 90-day program', async () => {
    const { headers } = await newUser('preview');
    const preview = await app.inject({
      method: 'POST',
      url: '/api/onboarding/preview',
      headers,
      payload: { ...previewBase, limitations: ['none'] },
    });
    expect(preview.statusCode, JSON.stringify(preview.json())).toBe(200);
    const firstWeekItems = preview.json().week.days.flatMap((day: any) => day.items);
    expect(firstWeekItems.length).toBeGreaterThan(0);
    const excludedExerciseId = firstWeekItems[0].exerciseId as string;

    const afterExclusion = await app.inject({
      method: 'POST',
      url: '/api/onboarding/preview',
      headers,
      payload: { ...previewBase, limitations: ['none'], excludedExerciseIds: [excludedExerciseId] },
    });
    expect(afterExclusion.statusCode).toBe(200);
    expect(afterExclusion.json().exercises.some((exercise: any) => exercise.id === excludedExerciseId)).toBe(false);

    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers,
      payload: onboardingPayload({
        excludedExerciseIds: [excludedExerciseId],
        selfRatings: noRatings,
      }),
    });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);
    expect(onboarding.json().excludedExerciseIds).toEqual([excludedExerciseId]);
    expect(onboarding.json().tasksCreated).toBeGreaterThan(0);

    const program = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(program.statusCode).toBe(200);
    const programItems = program.json().currentWeek.days.flatMap((day: any) => day.items);
    expect(programItems.length).toBeGreaterThan(0);
    expect(programItems.some((item: any) => item.exerciseId === excludedExerciseId)).toBe(false);

    const exported = await app.inject({ method: 'GET', url: '/api/me/export', headers });
    expect(exported.statusCode).toBe(200);
    expect(exported.json().measurements.filter((item: any) => item.source === 'onboarding')).toEqual([]);
    expect(exported.json().directions.every((item: any) => item.selfRating === null)).toBe(true);
  });

  it('does not confuse missing/evaluated data with 0% failure', async () => {
    const { headers } = await newUser('stats');
    const onboarding = await app.inject({ method: 'POST', url: '/api/onboarding', headers, payload: onboardingPayload() });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);

    const before = await app.inject({ method: 'GET', url: '/api/analytics/overview?days=30', headers });
    expect(before.statusCode).toBe(200);
    expect(before.json().taskStats.total).toBeGreaterThan(0);
    expect(before.json().taskStats.scheduled).toBeGreaterThan(0);
    expect(before.json().taskStats.evaluated).toBe(0);
    expect(before.json().selfRatings.every((item: any) => item.latestValue === null)).toBe(true);

    const tasks = await app.inject({ method: 'GET', url: '/api/tasks', headers });
    const first = tasks.json().tasks.find((task: any) => task.status === 'scheduled');
    expect(first).toBeTruthy();
    const completed = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${first.id}/complete`,
      headers,
      payload: { status: 'completed', note: 'Регрессионная проверка' },
    });
    expect(completed.statusCode, JSON.stringify(completed.json())).toBe(200);

    const after = await app.inject({ method: 'GET', url: '/api/analytics/overview?days=30', headers });
    expect(after.statusCode).toBe(200);
    expect(after.json().taskStats.evaluated).toBeGreaterThanOrEqual(1);
    expect(after.json().taskStats.completed).toBeGreaterThanOrEqual(1);
    expect(after.json().taskStats.adherence).toBeGreaterThan(0);
  });

  it('does not record AI consent without a configured recipient', async () => {
    const { headers } = await newUser('no-ai');
    const response = await app.inject({
      method: 'POST',
      url: '/api/me/ai-consent',
      headers,
      payload: { allowed: true },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('AI_NOT_CONFIGURED');
    const me = await app.inject({ method: 'GET', url: '/api/me', headers });
    expect(me.json().consents.aiProcessing).toBe(false);
  });
});
