import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';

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
});
