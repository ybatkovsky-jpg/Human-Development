import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';

let app: FastifyInstance;
let token: string;
let devKey: string;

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
      telegramBotToken: 'test-bot-token',
      telegramBotUsername: 'human2_test_bot',
      telegramWebhookSecret: 'test-webhook-secret',
      sessionSecret: 'test-secret-for-human-development-2-00000000000000000000',
      aiProvider: 'none',
      aiBaseUrl: '',
      aiModel: '',
      aiApiKey: '',
    },
    { skipScheduler: true },
  );
  devKey = 'smoke-device-key-0001';
  const auth = await app.inject({
    method: 'POST',
    url: '/api/auth/dev',
    payload: { devKey, displayName: 'Тестовый пользователь', acceptPrivacy: true },
  });
  expect(auth.statusCode).toBe(200);
  token = auth.json().token;
});

afterAll(async () => {
  await app.close();
});

function authHeaders() {
  return { authorization: `Bearer ${token}` };
}

describe('API smoke', () => {
  it('serves config, health and research catalog', async () => {
    const health = await app.inject({ method: 'GET', url: '/api/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json().status).toBe('ok');
    const catalog = await app.inject({ method: 'GET', url: '/api/catalog/exercises' });
    expect(catalog.statusCode).toBe(200);
    expect(catalog.json().exercises.length).toBe(58);
    expect(catalog.json().exercises.filter((exercise: any) => !exercise.isPlatformPractice).length).toBe(40);
    expect(catalog.json().exercises.filter((exercise: any) => exercise.isPlatformPractice).length).toBe(18);
    const directions = await app.inject({ method: 'GET', url: '/api/catalog/directions' });
    expect(directions.json().directions.length).toBe(7);
    const metrics = await app.inject({ method: 'GET', url: '/api/catalog/metrics' });
    expect(metrics.json().metrics.length).toBe(39);
    expect(metrics.json().metrics.filter((metric: any) => metric.origin === 'platform:self-rating').length).toBe(7);
    expect(metrics.json().metrics.filter((metric: any) => metric.origin === 'platform:measurement').length).toBe(2);
    const skills = await app.inject({ method: 'GET', url: '/api/catalog/skills' });
    expect(skills.json().skills.length).toBe(51);
    const research = await app.inject({ method: 'GET', url: '/api/catalog/research' });
    expect(research.json().sources.length).toBe(35);
    expect(research.json().hypotheses.length).toBe(10);
  });

  it('requires auth for private data', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/dashboard' });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('UNAUTHORIZED');
  });

  it('completes onboarding and creates a program with tasks', async () => {
    const before = await app.inject({ method: 'GET', url: '/api/me', headers: authHeaders() });
    expect(before.statusCode).toBe(200);
    expect(before.json().onboardingRequired).toBe(true);

    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers: authHeaders(),
      payload: {
        displayName: 'Тестовый пользователь',
        timezone: 'Asia/Vladivostok',
        dailyMinutes: 60,
        primaryGoal: 'Научиться устойчиво заниматься математикой',
        priorities: ['intellectual', 'physical'],
        limitations: ['none'],
        selfRatings: {
          physical: 5,
          intellectual: 7,
          psychological: 6,
          moral: 8,
          social: 6,
          creative: 4,
          practical: 5,
        },
        constraintsText: 'Нет ограничений, кроме времени.',
        opportunitiesText: 'Есть 60 минут утром.',
        interests: ['математика', 'логика'],
        aiProcessingAllowed: false,
        telegramNotifications: false,
      },
    });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);
    expect(onboarding.json().completed).toBe(true);
    expect(onboarding.json().programVersion).toBe(1);
    expect(onboarding.json().tasksCreated).toBeGreaterThan(7);

    const me = await app.inject({ method: 'GET', url: '/api/me', headers: authHeaders() });
    expect(me.json().onboardingRequired).toBe(false);
    expect(me.json().directions.length).toBe(7);
    expect(me.json().directions.reduce((sum: number, item: any) => sum + item.priority, 0)).toBe(3);

    const program = await app.inject({ method: 'GET', url: '/api/program', headers: authHeaders() });
    expect(program.statusCode).toBe(200);
    expect(program.json().currentWeek.days.length).toBe(7);
    expect(program.json().budgetMinutes).toBe(60);
    expect(program.json().currentWeek.days.every((day: any) => day.totalMinutes <= 60)).toBe(true);

    const dashboard = await app.inject({ method: 'GET', url: '/api/dashboard', headers: authHeaders() });
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json().tasksToday.length).toBeGreaterThan(0);
    expect(dashboard.json().program.budgetMinutes).toBe(60);

    const tasks = await app.inject({ method: 'GET', url: '/api/tasks', headers: authHeaders() });
    expect(tasks.statusCode).toBe(200);
    expect(tasks.json().tasks.length).toBeGreaterThan(0);
    expect(tasks.json().tasks[0].title).toBeTruthy();
  });

  it('completes, partially completes, skips, reschedules and repeats tasks', async () => {
    const tasks = await app.inject({ method: 'GET', url: '/api/tasks', headers: authHeaders() });
    const scheduled = tasks
      .json()
      .tasks.filter((task: any) => task.status === 'scheduled')
      .slice(0, 5);
    expect(scheduled.length).toBeGreaterThanOrEqual(4);

    const completed = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${scheduled[0].id}/complete`,
      headers: authHeaders(),
      payload: {
        status: 'completed',
        note: 'Тестовое выполнение',
        completedMinutes: scheduled[0].durationMin,
        perceivedEffort: 4,
        difficulty: 5,
      },
    });
    expect(completed.statusCode, JSON.stringify(completed.json())).toBe(200);
    expect(completed.json().task.status).toBe('completed');
    expect(completed.json().task.results[0].status).toBe('completed');

    const partial = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${scheduled[1].id}/complete`,
      headers: authHeaders(),
      payload: { status: 'partial', progress: 40, note: 'Часть выполнена' },
    });
    expect(partial.statusCode).toBe(200);
    expect(partial.json().task.status).toBe('partial');

    const skipped = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${scheduled[2].id}/skip`,
      headers: authHeaders(),
      payload: { reason: 'Не успел' },
    });
    expect(skipped.statusCode).toBe(200);
    expect(skipped.json().task.status).toBe('skipped');

    const repeat = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${scheduled[0].id}/repeat`,
      headers: authHeaders(),
      payload: {},
    });
    expect(repeat.statusCode).toBe(201);
    expect(repeat.json().task.status).toBe('scheduled');

    const rescheduled = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${scheduled[3].id}/reschedule`,
      headers: authHeaders(),
      payload: { dueDate: '2099-01-01' },
    });
    expect(rescheduled.statusCode).toBe(200);
    expect(rescheduled.json().task.dueDate).toBe('2099-01-01');
  });

  it('saves measurements and builds analytics from real data', async () => {
    const measurement = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers: authHeaders(),
      payload: { metricId: 'P-SLEEP-HOURS', value: 7.5, measuredAt: '2026-12-31', note: 'Тестовый сон' },
    });
    expect(measurement.statusCode, JSON.stringify(measurement.json())).toBe(201);
    const analytics = await app.inject({ method: 'GET', url: '/api/analytics/overview?days=30', headers: authHeaders() });
    expect(analytics.statusCode).toBe(200);
    const body = analytics.json();
    expect(body.sleep.points.length).toBeGreaterThan(0);
    expect(body.taskStats.total).toBeGreaterThan(0);
    expect(body.taskStats.byDirection.length).toBe(7);
    expect(body).not.toHaveProperty('personalityIndex');

    const directions = await app.inject({ method: 'GET', url: '/api/directions', headers: authHeaders() });
    expect(directions.statusCode).toBe(200);
    expect(directions.json().directions.length).toBe(7);
    const intellectual = await app.inject({ method: 'GET', url: '/api/directions/intellectual', headers: authHeaders() });
    expect(intellectual.statusCode).toBe(200);
    expect(intellectual.json().exercises.length).toBe(10);
    expect(intellectual.json().metrics.length).toBeGreaterThan(0);
  });

  it('starts and completes a challenge with criteria', async () => {
    const challenges = await app.inject({ method: 'GET', url: '/api/catalog/challenges' });
    expect(challenges.json().challenges.length).toBe(12);
    const started = await app.inject({
      method: 'POST',
      url: '/api/challenges/CH2-03/start',
      headers: authHeaders(),
    });
    expect(started.statusCode, JSON.stringify(started.json())).toBe(201);
    const attempt = started.json().attempt;
    expect(attempt.status).toBe('active');
    expect(attempt.criteria.length).toBe(3);
    const completed = await app.inject({
      method: 'POST',
      url: `/api/challenges/attempts/${attempt.id}/complete`,
      headers: authHeaders(),
      payload: { selfCheck: [true, true, true], reflection: 'Тестовая рефлексия' },
    });
    expect(completed.statusCode).toBe(200);
    expect(completed.json().attempt.status).toBe('completed');
    expect(completed.json().attempt.passed).toBe(true);
  });

  it('exports and deletes account data', async () => {
    const beforeDelete = await app.inject({ method: 'GET', url: '/api/me/export', headers: authHeaders() });
    expect(beforeDelete.statusCode).toBe(200);
    expect(beforeDelete.json().format).toBe('human-development-2-export@1');
    expect(beforeDelete.json().profile.timezone).toBe('Asia/Vladivostok');
    const wrong = await app.inject({ method: 'DELETE', url: '/api/me', headers: authHeaders(), payload: { confirm: 'yes' } });
    expect(wrong.statusCode).toBe(400);
    const deleted = await app.inject({ method: 'DELETE', url: '/api/me', headers: authHeaders(), payload: { confirm: 'DELETE' } });
    expect(deleted.statusCode).toBe(200);
    const afterDelete = await app.inject({ method: 'GET', url: '/api/me', headers: authHeaders() });
    expect(afterDelete.statusCode).toBe(401);
  });
});
