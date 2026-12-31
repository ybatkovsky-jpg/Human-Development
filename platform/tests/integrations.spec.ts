import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/server/app.js';
import { createTestTelegramInitData } from '../src/server/auth.js';
import { loadConfig } from '../src/server/config.js';
import { openDatabase, run, all, get, type Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import { upsertTelegramUser, acceptPrivacy } from '../src/server/services/users.js';
import { generateProgram, ensureTaskInstances } from '../src/server/services/program.js';
import { runSchedulerTick } from '../src/server/services/notifications.js';
import { TelegramClient } from '../src/server/services/telegram.js';
import { addDays, localDate, localTimeParts, nowIso } from '../src/server/utils.js';
import { AI_CONSENT_VERSION } from '../src/shared/legal.js';
import { aiRecipientKey } from '../src/server/services/ai-recipient.js';
import { hasAiConsent } from '../src/server/services/users.js';

const baseOverrides = {
  nodeEnv: 'test',
  databasePath: ':memory:',
  migrationsDir: resolve(process.cwd(), 'migrations'),
  seedDir: resolve(process.cwd(), 'data'),
  webDistDir: resolve(process.cwd(), 'dist', 'web'),
  allowDevAuth: true,
  rateLimitDisabled: true,
  schedulerEnabled: false,
  telegramBotUsername: 'integration_test_bot',
  telegramWebhookSecret: 'integration-webhook-secret',
  sessionSecret: 'integration-test-secret-for-human-development-2-000000000000000000',
  aiProvider: 'none' as const,
  aiBaseUrl: '',
  aiModel: '',
  aiApiKey: '',
};

interface StubRequest {
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  body: any;
}

interface StubServer {
  url: string;
  requests: StubRequest[];
  close: () => Promise<void>;
}

async function startStub(handler: (request: StubRequest, response: ServerResponse) => void): Promise<StubServer> {
  const requests: StubRequest[] = [];
  const server: Server = createServer((req: IncomingMessage, res: ServerResponse) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      let body: any;
      try { body = raw ? JSON.parse(raw) : null; } catch { body = raw; }
      const entry: StubRequest = { method: req.method ?? 'GET', url: req.url ?? '/', headers: req.headers, body };
      requests.push(entry);
      handler(entry, res);
    });
  });
  await new Promise<void>((resolvePromise) => server.listen(0, '127.0.0.1', resolvePromise));
  const address = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${address.port}`,
    requests,
    close: () => new Promise<void>((resolvePromise, reject) => server.close((error) => error ? reject(error) : resolvePromise())),
  };
}

describe('Telegram Mini App and bot protocol', () => {
  let app: FastifyInstance;
  let stub: StubServer;
  let token: string;

  beforeAll(async () => {
    stub = await startStub((request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ ok: true, result: { message_id: 100 + stub?.requests.length } }));
    });
    app = await buildApp(
      {
        ...baseOverrides,
        telegramBotToken: 'telegram-test-bot-token',
        telegramApiBase: stub.url,
        appUrl: 'https://human2.example.test',
      },
      { skipScheduler: true },
    );
    const initData = createTestTelegramInitData('telegram-test-bot-token', {
      id: 777002,
      first_name: 'Telegram User',
      username: 'telegram_user',
      language_code: 'ru',
    });
    const auth = await app.inject({ method: 'POST', url: '/api/auth/telegram', payload: { initData, acceptPrivacy: true } });
    expect(auth.statusCode, JSON.stringify(auth.json())).toBe(200);
    token = auth.json().token;
    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers: { authorization: `Bearer ${token}`, 'x-telegram-init-data': initData },
      payload: {
        timezone: 'UTC',
        dailyMinutes: 30,
        primaryGoal: 'Проверить Telegram-протокол',
        priorities: ['intellectual'],
        selfRatings: { physical: 5, intellectual: 5, psychological: 5, moral: 5, social: 5, creative: 5, practical: 5 },
        limitations: ['none'],
        constraintsText: '',
        opportunitiesText: '',
        interests: [],
        aiProcessingAllowed: false,
        telegramNotifications: true,
      },
    });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);
  });

  afterAll(async () => {
    await app.close();
    await stub.close();
  });

  it('verifies initData, handles /start and /today, and deduplicates update_id', async () => {
    const startPayload = {
      update_id: 1001,
      message: { message_id: 1, from: { id: 777002, first_name: 'Telegram User' }, chat: { id: 777002, type: 'private' }, text: '/start' },
    };
    const start = await app.inject({
      method: 'POST',
      url: '/api/telegram/webhook',
      headers: { 'x-telegram-bot-api-secret-token': 'integration-webhook-secret' },
      payload: startPayload,
    });
    expect(start.statusCode, JSON.stringify(start.json())).toBe(200);
    expect(start.json().result).toBe('done');
    expect(stub.requests.length).toBe(1);
    expect(stub.requests[0].url).toContain('/sendMessage');
    expect(stub.requests[0].body.chat_id).toBe(777002);
    expect(stub.requests[0].body.reply_markup.inline_keyboard[0][0].web_app.url).toBe('https://human2.example.test');

    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/telegram/webhook',
      headers: { 'x-telegram-bot-api-secret-token': 'integration-webhook-secret' },
      payload: startPayload,
    });
    expect(duplicate.statusCode).toBe(200);
    expect(duplicate.json().result).toBe('duplicate');
    expect(stub.requests.length).toBe(1);

    const today = await app.inject({
      method: 'POST',
      url: '/api/telegram/webhook',
      headers: { 'x-telegram-bot-api-secret-token': 'integration-webhook-secret' },
      payload: { update_id: 1002, message: { message_id: 2, from: { id: 777002, first_name: 'Telegram User' }, chat: { id: 777002, type: 'private' }, text: '/today' } },
    });
    expect(today.statusCode, JSON.stringify(today.json())).toBe(200);
    expect(stub.requests.length).toBe(2);
    expect(stub.requests[1].body.text).toContain('Задания на');
  });
});

describe('AI provider adapter and consent', () => {
  let app: FastifyInstance;
  let stub: StubServer;
  let token: string;
  let failModels = false;
  let failModelProbe = false;

  beforeAll(async () => {
    stub = await startStub((request, response) => {
      if (request.url === '/chat/completions') {
        if (failModelProbe) {
          response.writeHead(500, { 'content-type': 'application/json' });
          response.end(JSON.stringify({ error: { message: 'model unavailable' } }));
          return;
        }
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({
          id: 'chatcmpl-test',
          object: 'chat.completion',
          choices: [{ index: 0, message: { role: 'assistant', content: 'Проверенный локальный ответ AI.' }, finish_reason: 'stop' }],
        }));
        return;
      }
      if (request.url === '/models') {
        response.writeHead(failModels ? 503 : 200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ data: [{ id: 'local-test-model' }] }));
        return;
      }
      response.writeHead(404).end();
    });
    app = await buildApp({
      ...baseOverrides,
      aiProvider: 'openai',
      aiBaseUrl: stub.url,
      aiModel: 'local-test-model',
      aiApiKey: 'test-ai-key',
    }, { skipScheduler: true });
    const auth = await app.inject({
      method: 'POST',
      url: '/api/auth/dev',
      payload: { devKey: 'integration-ai-device-key', displayName: 'AI Test', acceptPrivacy: true },
    });
    expect(auth.statusCode, JSON.stringify(auth.json())).toBe(200);
    token = auth.json().token;
  });

  afterAll(async () => {
    await app.close();
    await stub.close();
  });

  it('requires consent before sending data to a configured provider', async () => {
    const noConsent = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { message: 'Проверь мой прогресс.' },
    });
    expect(noConsent.statusCode).toBe(403);
    expect(noConsent.json().error.code).toBe('AI_CONSENT_REQUIRED');
    expect(stub.requests.length).toBe(0);
  });

  it('calls an OpenAI-compatible endpoint and stores a non-authoritative AI interaction', async () => {
    const aiConfig = loadConfig({
      ...baseOverrides,
      aiProvider: 'openai',
      aiBaseUrl: stub.url,
      aiModel: 'local-test-model',
      aiApiKey: 'test-ai-key',
    });
    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        timezone: 'UTC',
        dailyMinutes: 30,
        primaryGoal: 'Проверить AI-протокол',
          priorities: ['intellectual'],
          selfRatings: { physical: 5, intellectual: 5, psychological: 5, moral: 5, social: 5, creative: 5, practical: 5 },
          limitations: ['none'],
        constraintsText: '',
        opportunitiesText: '',
        interests: [],
        aiProcessingAllowed: true,
        aiConsentRecipient: aiRecipientKey(aiConfig),
        aiConsentVersion: AI_CONSENT_VERSION,
        telegramNotifications: false,
      },
    });
    expect(onboarding.statusCode).toBe(201);
    const status = await app.inject({ method: 'GET', url: '/api/ai/status', headers: { authorization: `Bearer ${token}` } });
    expect(status.json().configured).toBe(true);
    expect(status.json().hasConsent).toBe(true);
    expect(status.json().connection.state).toBe('unverified');
    expect(status.json().processingLocation).toBe('local');
    expect(status.json().dataCategories.length).toBeGreaterThan(4);

    const measurement = await app.inject({
      method: 'POST',
      url: '/api/measurements',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        metricId: 'P-SLEEP-HOURS',
        value: 7,
        measuredAt: new Date().toISOString().slice(0, 10),
        note: 'PRIVATE_AI_NOTE',
      },
    });
    expect(measurement.statusCode, JSON.stringify(measurement.json())).toBe(201);

    const chat = await app.inject({
      method: 'POST',
      url: '/api/ai/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { kind: 'program_advice', message: 'Предложи, что можно поправить в программе.' },
    });
    expect(chat.statusCode, JSON.stringify(chat.json())).toBe(200);
    expect(chat.json().answer).toBe('Проверенный локальный ответ AI.');
    expect(chat.json().provider).toBe('openai');
    expect(chat.json().model).toBe('local-test-model');
    expect(chat.json().canRefuse).toBe(true);
    expect(chat.json().disclaimer).toContain('не медицинская');
    expect(stub.requests.length).toBe(1);
    expect(stub.requests[0].headers.authorization).toBe('Bearer test-ai-key');
    expect(stub.requests[0].body.model).toBe('local-test-model');
    expect(stub.requests[0].body.messages[0].role).toBe('system');
    expect(JSON.stringify(stub.requests[0].body.messages)).toContain('Не меняй программу');
    expect(JSON.stringify(stub.requests[0].body.messages)).toContain('taskStatsLast14Days');
    const outbound = JSON.stringify(stub.requests[0].body.messages);
    expect(outbound).not.toContain('PRIVATE_AI_NOTE');
    expect(outbound).not.toContain('AI Test');
    expect(outbound).not.toContain('valueText');
    expect(outbound).not.toContain('"note"');

    const afterChat = await app.inject({ method: 'GET', url: '/api/ai/status', headers: { authorization: `Bearer ${token}` } });
    expect(afterChat.json().connection.state).toBe('available');
    expect(afterChat.json().connection.modelVerified).toBe(true);
    failModels = true;
    const failedCheck = await app.inject({
      method: 'POST',
      url: '/api/ai/check',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(failedCheck.statusCode).toBe(200);
    expect(failedCheck.json().connection.state).toBe('error');
    expect(failedCheck.json().connection.apiReachable).toBe(false);
    failModels = false;
    const successfulCheck = await app.inject({
      method: 'POST',
      url: '/api/ai/check',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(successfulCheck.json().connection.state).toBe('available');
    expect(successfulCheck.json().connection.modelVerified).toBe(true);
    failModelProbe = true;
    const modelFailure = await app.inject({
      method: 'POST',
      url: '/api/ai/check',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(modelFailure.json().connection.state).toBe('error');
    expect(modelFailure.json().connection.apiReachable).toBe(true);
    expect(modelFailure.json().connection.modelVerified).toBe(false);
    expect(modelFailure.json().connection.error).toContain('модель не ответила');
    failModelProbe = false;

    const history = await app.inject({ method: 'GET', url: '/api/ai/history', headers: { authorization: `Bearer ${token}` } });
    expect(history.statusCode).toBe(200);
    expect(history.json().interactions[0].provider).toBe('openai');
    expect(history.json().interactions[0].status).toBe('ok');
  });
});

describe('AI consent recipient binding', () => {
  it('invalidates consent when provider, endpoint or model changes', () => {
    const recipientA = loadConfig({
      ...baseOverrides,
      aiProvider: 'openai',
      aiBaseUrl: 'https://ai.example.test/v1',
      aiModel: 'model-a',
      aiApiKey: 'test-key',
    });
    const profile = {
      consents_json: JSON.stringify({
        ai: {
          processingAllowed: true,
          version: AI_CONSENT_VERSION,
          recipient: aiRecipientKey(recipientA),
        },
      }),
    } as any;
    expect(hasAiConsent(profile, recipientA)).toBe(true);
    expect(hasAiConsent(profile, loadConfig({ ...recipientA, aiModel: 'model-b' }))).toBe(false);
    expect(hasAiConsent(profile, loadConfig({ ...recipientA, aiBaseUrl: 'https://other.example.test/v1' }))).toBe(false);
    expect(hasAiConsent(profile, loadConfig({ ...recipientA, aiProvider: 'ollama' }))).toBe(false);
    expect(hasAiConsent(profile, loadConfig({ ...recipientA, aiProvider: 'none', aiConfigured: false }))).toBe(false);
  });
});

describe('Scheduler, notifications and adaptation engine', () => {
  let db: Db;
  let stub: StubServer;

  beforeAll(async () => {
    db = openDatabase(':memory:');
    runMigrations(db, resolve(process.cwd(), 'migrations'));
    seedCatalog(db, resolve(process.cwd(), 'data'));
    stub = await startStub((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ ok: true, result: { message_id: 501 } }));
    });
  });

  afterAll(async () => {
    db.close();
    await stub.close();
  });

  it('creates one daily digest and sends it through the Telegram protocol once', async () => {
    const tg = upsertTelegramUser(db, { id: 777003, first_name: 'Scheduler User' });
    acceptPrivacy(db, tg.user.id, 'test');
    const now = new Date();
    const tz = 'UTC';
    const time = localTimeParts(now, tz);
    const today = localDate(now, tz);
    run(
      db,
      `UPDATE profiles SET timezone = ?, onboarding_completed_at = ?, notification_prefs_json = ? WHERE user_id = ?`,
      [
        tz,
        nowIso(),
        JSON.stringify({ dailyTasks: true, weeklyReports: false, challengeDeadlines: false, telegramEnabled: true, reminderHour: time.hour, weeklyReportDay: 1 }),
        tg.user.id,
      ],
    );
    const config = loadConfig({
      ...baseOverrides,
      nodeEnv: 'test',
      schedulerEnabled: true,
      telegramBotToken: 'scheduler-test-token',
      telegramApiBase: stub.url,
      appUrl: 'https://human2.example.test',
      telegramWebhookSecret: 'scheduler-webhook-secret',
      databasePath: ':memory:',
      sessionSecret: baseOverrides.sessionSecret,
    });
    generateProgram(db, tg.user.id, {
      budgetMinutes: 30,
      priorities: ['intellectual'],
      startDate: today,
      effectiveFrom: today,
    });
    ensureTaskInstances(db, tg.user.id, { throughDays: 7, now });
    const client = new TelegramClient(config);
    const first = await runSchedulerTick(db, config, now, client);
    expect(first.enabled).toBe(true);
    expect(first.created).toBeGreaterThanOrEqual(1);
    const notifications = all<{ delivery_status: string; type: string }>(db, 'SELECT * FROM notifications WHERE user_id = ?', [tg.user.id]);
    expect(notifications.some((notification) => notification.type === 'daily_tasks' && notification.delivery_status === 'sent')).toBe(true);
    const sentCount = stub.requests.length;
    expect(sentCount).toBeGreaterThanOrEqual(1);

    const second = await runSchedulerTick(db, config, now, client);
    expect(second.delivery.sent).toBe(0);
    expect(stub.requests.length).toBe(sentCount);
  });

  it('proposes recovery from fatigue and requires explicit acceptance before creating a new version', async () => {
    const tg = upsertTelegramUser(db, { id: 777004, first_name: 'Adaptation User' });
    acceptPrivacy(db, tg.user.id, 'test');
    const now = new Date();
    const today = localDate(now, 'UTC');
    run(db, 'UPDATE profiles SET timezone = ?, onboarding_completed_at = ? WHERE user_id = ?', ['UTC', nowIso(), tg.user.id]);
    generateProgram(db, tg.user.id, {
      budgetMinutes: 60,
      priorities: ['intellectual', 'physical'],
      startDate: today,
      effectiveFrom: today,
      changeReason: 'Adaptation test seed',
    });
    ensureTaskInstances(db, tg.user.id, { throughDays: 7, now });
    const instances = all<{ id: string; due_date: string }>(db, 'SELECT id, due_date FROM task_instances WHERE user_id = ? ORDER BY due_date LIMIT 5', [tg.user.id]);
    expect(instances.length).toBe(5);
    instances.forEach((instance, index) => {
      run(db, "UPDATE task_instances SET status = 'completed', progress = 100, completed_at = ?, due_date = ? WHERE id = ?", [nowIso(), addDays(today, -10 + index), instance.id]);
    });
    run(
      db,
      `INSERT INTO measurements (id, user_id, metric_id, value, measured_at, source, created_at)
       VALUES (?, ?, 'S05', 9, ?, 'test', ?)`,
      [`adaptation-measurement-${Date.now()}`, tg.user.id, now.toISOString(), nowIso()],
    );
    const { maybeCreateAdaptationSuggestion, acceptRecommendation } = await import('../src/server/services/adaptation.js');
    const recommendation = maybeCreateAdaptationSuggestion(db, tg.user.id, now);
    expect(recommendation).not.toBeNull();
    expect(recommendation!.type).toBe('recovery');
    const before = get<{ budget: number; version: number }>(
      db,
      "SELECT json_extract(content_json, '$.budgetMinutes') AS budget, version FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?) ORDER BY version DESC LIMIT 1",
      [tg.user.id],
    );
    expect(before!.budget).toBe(60);
    const accepted = acceptRecommendation(db, tg.user.id, recommendation!.id);
    expect(accepted.recommendation.status).toBe('accepted');
    expect(accepted.programVersionId).toBeTruthy();
    const after = get<{ budget: number; version: number }>(
      db,
      "SELECT json_extract(content_json, '$.budgetMinutes') AS budget, version FROM program_versions WHERE program_id = (SELECT id FROM programs WHERE user_id = ?) ORDER BY version DESC LIMIT 1",
      [tg.user.id],
    );
    expect(after!.version).toBe(2);
    expect(after!.budget).toBeLessThan(60);
    expect(after!.budget).toBeGreaterThanOrEqual(15);
  });

  it('does not increase load without sufficient sleep-duration, sleep-quality and fatigue evidence', async () => {
    const tg = upsertTelegramUser(db, { id: 777005, first_name: 'Adaptation Data User' });
    acceptPrivacy(db, tg.user.id, 'test');
    const now = new Date();
    const today = localDate(now, 'UTC');
    run(
      db,
      "UPDATE profiles SET timezone = 'UTC', daily_minutes = 90, onboarding_completed_at = ? WHERE user_id = ?",
      [nowIso(), tg.user.id],
    );
    generateProgram(db, tg.user.id, {
      budgetMinutes: 30,
      priorities: ['intellectual', 'physical'],
      startDate: today,
      effectiveFrom: today,
      changeReason: 'Adaptation missing-data seed',
    });
    ensureTaskInstances(db, tg.user.id, { throughDays: 14, now });
    const instances = all<{ id: string }>(
      db,
      "SELECT id FROM task_instances WHERE user_id = ? AND status = 'scheduled' ORDER BY due_date LIMIT 12",
      [tg.user.id],
    );
    expect(instances.length).toBeGreaterThanOrEqual(10);
    instances.slice(0, 10).forEach((instance, index) => {
      run(
        db,
        "UPDATE task_instances SET status = 'completed', progress = 100, completed_at = ?, due_date = ? WHERE id = ?",
        [nowIso(), addDays(today, -12 + index), instance.id],
      );
    });
    run(
      db,
      `INSERT INTO task_results (id, user_id, task_instance_id, status, completed_minutes, difficulty, created_at)
       VALUES (?, ?, ?, 'completed', 10, 3, ?)`,
      [randomUUID(), tg.user.id, instances[0].id, nowIso()],
    );
    // The legacy mixed X03 metric must not be interpreted as hours of sleep.
    run(
      db,
      `INSERT INTO measurements (id, user_id, metric_id, value, measured_at, source, created_at)
       VALUES (?, ?, 'X03', 5, ?, 'test', ?)`,
      [randomUUID(), tg.user.id, nowIso(), nowIso()],
    );
    const { maybeCreateAdaptationSuggestion } = await import('../src/server/services/adaptation.js');
    expect(maybeCreateAdaptationSuggestion(db, tg.user.id, now)).toBeNull();

    for (const [metricId, value] of [
      ['P-SLEEP-HOURS', 7.5],
      ['P-SLEEP-QUALITY', 8],
      ['S05', 3],
    ] as const) {
      for (let index = 0; index < 3; index += 1) {
        // Three separate local days: the engine must count observation days,
        // not rows. Three rows with the same timestamp are one day only.
        const measuredAt = new Date(now.getTime() - index * 24 * 60 * 60 * 1000).toISOString();
        run(
          db,
          `INSERT INTO measurements (id, user_id, metric_id, value, measured_at, source, created_at)
           VALUES (?, ?, ?, ?, ?, 'test', ?)`,
          [randomUUID(), tg.user.id, metricId, value, measuredAt, nowIso()],
        );
      }
    }
    const recommendation = maybeCreateAdaptationSuggestion(db, tg.user.id, now);
    expect(recommendation).not.toBeNull();
    expect(recommendation!.type).toBe('increase_challenge');
    const explanation = JSON.parse(recommendation!.explanation);
    expect(explanation.avgSleepDurationHours).toBe(7.5);
    expect(explanation.avgSleepQuality).toBe(8);
    expect(explanation.observationCounts).toEqual({ sleepDuration: 3, sleepQuality: 3, fatigue: 3 });
  });
});
