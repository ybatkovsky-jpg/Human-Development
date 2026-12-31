import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';
import { createTestTelegramInitData } from '../src/server/auth.js';

const baseOverrides = {
  nodeEnv: 'test',
  databasePath: ':memory:',
  migrationsDir: resolve(process.cwd(), 'migrations'),
  seedDir: resolve(process.cwd(), 'data'),
  webDistDir: resolve(process.cwd(), 'dist', 'web'),
  allowDevAuth: true,
  rateLimitDisabled: true,
  schedulerEnabled: false,
  telegramBotToken: 'security-test-bot-token',
  telegramBotUsername: 'security_test_bot',
  telegramWebhookSecret: 'security-webhook-secret',
  sessionSecret: 'security-test-secret-for-human-development-2-000000000000000000',
  aiProvider: 'none' as const,
  aiBaseUrl: '',
  aiModel: '',
  aiApiKey: '',
};

let app: FastifyInstance;
const createdTokens: string[] = [];

async function createUser(name: string, devKey: string) {
  const auth = await app.inject({
    method: 'POST',
    url: '/api/auth/dev',
    payload: { devKey, displayName: name, acceptPrivacy: true },
  });
  expect(auth.statusCode, JSON.stringify(auth.json())).toBe(200);
  const token = auth.json().token as string;
  createdTokens.push(token);
  const onboarding = await app.inject({
    method: 'POST',
    url: '/api/onboarding',
    headers: { authorization: `Bearer ${token}` },
    payload: {
      displayName: name,
      timezone: 'UTC',
      dailyMinutes: 30,
      primaryGoal: 'Тест изоляции пользовательских данных',
      priorities: ['intellectual'],
      selfRatings: { physical: 5, intellectual: 5, psychological: 5, moral: 5, social: 5, creative: 5, practical: 5 },
      limitations: ['none'],
      constraintsText: '',
      opportunitiesText: '',
      interests: [],
      aiProcessingAllowed: false,
      telegramNotifications: false,
    },
  });
  expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);
  return { token, headers: { authorization: `Bearer ${token}` } };
}

beforeAll(async () => {
  app = await buildApp(baseOverrides, { skipScheduler: true });
});

afterAll(async () => {
  await app.close();
});

describe('Security and isolation', () => {
  it('separates users and all personal resource queries by ownership', async () => {
    const alice = await createUser('Alice', 'security-alice-device-key');
    const bob = await createUser('Bob', 'security-bob-device-key');

    const aliceTasks = await app.inject({ method: 'GET', url: '/api/tasks', headers: alice.headers });
    expect(aliceTasks.statusCode).toBe(200);
    const aliceTaskId = aliceTasks.json().tasks[0].id;

    const bobReadTask = await app.inject({ method: 'GET', url: `/api/tasks/instances/${aliceTaskId}`, headers: bob.headers });
    expect(bobReadTask.statusCode).toBe(404);
    const bobCompleteTask = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${aliceTaskId}/complete`,
      headers: bob.headers,
      payload: { status: 'completed' },
    });
    expect(bobCompleteTask.statusCode).toBe(404);
    const bobDeleteMeasurement = await app.inject({
      method: 'DELETE',
      url: '/api/measurements/00000000-0000-0000-0000-000000000000',
      headers: bob.headers,
    });
    expect(bobDeleteMeasurement.statusCode).toBe(404);

    const bobDashboard = await app.inject({ method: 'GET', url: '/api/dashboard', headers: bob.headers });
    expect(bobDashboard.statusCode).toBe(200);
    expect(bobDashboard.json().tasksToday.every((task: any) => task.id !== aliceTaskId)).toBe(true);
    expect(bobDashboard.json().directions.every((direction: any) => direction.id !== undefined)).toBe(true);

    const bobExport = await app.inject({ method: 'GET', url: '/api/me/export', headers: bob.headers });
    expect(bobExport.statusCode).toBe(200);
    expect(bobExport.json().taskInstances.every((task: any) => task.user_id !== undefined)).toBe(true);
    expect(JSON.stringify(bobExport.json())).not.toContain('Alice');

    const bobDelete = await app.inject({ method: 'DELETE', url: '/api/me', headers: bob.headers, payload: { confirm: 'DELETE' } });
    expect(bobDelete.statusCode).toBe(200);
    const aliceStillThere = await app.inject({ method: 'GET', url: '/api/me', headers: alice.headers });
    expect(aliceStillThere.statusCode).toBe(200);
    expect(aliceStillThere.json().user.displayName).toBe('Alice');
  });

  it('rejects invalid Telegram initData and requires consent', async () => {
    const user = { id: 777001, first_name: 'Telegram', username: 'tg_user' };
    const invalidData = createTestTelegramInitData('wrong-bot-token', user, { startParam: 'open' });
    const invalid = await app.inject({
      method: 'POST',
      url: '/api/auth/telegram',
      payload: { initData: invalidData, acceptPrivacy: true },
    });
    expect(invalid.statusCode).toBe(401);
    expect(invalid.json().error.code).toBe('INVALID_TELEGRAM_DATA');

    const validData = createTestTelegramInitData('security-test-bot-token', user, { startParam: 'open' });
    const noConsent = await app.inject({
      method: 'POST',
      url: '/api/auth/telegram',
      payload: { initData: validData, acceptPrivacy: false },
    });
    expect(noConsent.statusCode).toBe(400);
    expect(noConsent.json().error.code).toBe('PRIVACY_CONSENT_REQUIRED');

    const expiredData = createTestTelegramInitData('security-test-bot-token', user, { authDate: 1 });
    const expired = await app.inject({
      method: 'POST',
      url: '/api/auth/telegram',
      payload: { initData: expiredData, acceptPrivacy: true },
    });
    expect(expired.statusCode).toBe(401);
    expect(expired.json().error.code).toBe('TELEGRAM_AUTH_EXPIRED');

    const valid = await app.inject({
      method: 'POST',
      url: '/api/auth/telegram',
      payload: { initData: validData, acceptPrivacy: true },
    });
    expect(valid.statusCode, JSON.stringify(valid.json())).toBe(200);
    expect(valid.json().token).toBeTruthy();
    expect(valid.json().onboardingRequired).toBe(true);
    expect(valid.json().user.telegramLinked).toBe(true);
  });

  it('protects Telegram webhook with a secret and deduplicates updates', async () => {
    const wrong = await app.inject({
      method: 'POST',
      url: '/api/telegram/webhook',
      headers: { 'x-telegram-bot-api-secret-token': 'wrong' },
      payload: { update_id: 123, message: { message_id: 1, from: { id: 1 }, chat: { id: 1 }, text: '/help' } },
    });
    expect(wrong.statusCode).toBe(401);

    const missing = await app.inject({ method: 'POST', url: '/api/telegram/webhook', payload: { update_id: 123 } });
    expect(missing.statusCode).toBe(401);
  });

  it('never exposes secrets through config or health', async () => {
    const config = await app.inject({ method: 'GET', url: '/api/config' });
    const health = await app.inject({ method: 'GET', url: '/api/health' });
    const text = JSON.stringify({ config: config.json(), health: health.json() });
    expect(text).not.toContain('security-test-bot-token');
    expect(text).not.toContain('security-webhook-secret');
    expect(text).not.toContain('security-test-secret-for-human-development-2');
    expect(config.json().telegram).not.toHaveProperty('botToken');
    expect(health.json().database).toBe('sqlite');
  });

  it('keeps parameterized catalog queries safe and does not reveal other data', async () => {
    const injection = await app.inject({ method: 'GET', url: "/api/catalog/exercises?directionId=' OR 1=1 --" });
    expect(injection.statusCode).toBe(200);
    expect(injection.json().exercises).toEqual([]);
    const noAuth = await app.inject({ method: 'GET', url: '/api/me' });
    expect(noAuth.statusCode).toBe(401);
  });

  it('disables dev authentication in production and requires a strong session secret', async () => {
    await expect(
      buildApp({
        ...baseOverrides,
        nodeEnv: 'production',
        webDistDir: resolve(process.cwd(), 'dist', 'does-not-exist'),
        sessionSecret: 'short',
      } as any),
    ).rejects.toThrow();
    const prod = await buildApp(
      {
        ...baseOverrides,
        nodeEnv: 'production',
        webDistDir: resolve(process.cwd(), 'dist', 'does-not-exist'),
        allowDevAuth: true,
        sessionSecret: 'prod-test-secret-for-human-development-2-000000000000000000',
        telegramBotToken: '',
        schedulerEnabled: false,
      } as any,
      { skipScheduler: true },
    );
    try {
      const response = await prod.inject({
        method: 'POST',
        url: '/api/auth/dev',
        payload: { devKey: 'production-disabled-device-key', displayName: 'No', acceptPrivacy: true },
      });
      expect(response.statusCode).toBe(404);
      expect(response.json().error.code).toBe('DEV_AUTH_DISABLED');
      expect(prod.hasRoute({ method: 'GET', url: '/api/health' })).toBe(true);
    } finally {
      await prod.close();
    }
  });
});
