import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { SignJWT } from 'jose';
import { buildApp } from '../src/server/app.js';
import { loadConfig } from '../src/server/config.js';
import { createTestTelegramInitData, signSessionToken, verifySessionToken } from '../src/server/auth.js';
import { all, get, openDatabase, run, type Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import {
  ensureTaskInstances,
  generateProgram,
  getProgramRow,
  parseProgramContent,
  proposedReplanBudget,
  versionEffectiveOn,
} from '../src/server/services/program.js';
import {
  acceptRecommendation,
  evaluateAdaptationSuggestion,
  maybeCreateAdaptationSuggestion,
} from '../src/server/services/adaptation.js';
import { insertMeasurement, normalizeMeasuredAt } from '../src/server/routes/measurements.js';
import { acceptPrivacy, upsertDevUser } from '../src/server/services/users.js';
import { aiRecipientKey } from '../src/server/services/ai-recipient.js';
import { AI_CONSENT_VERSION } from '../src/shared/legal.js';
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
  telegramBotUsername: 'h2_ux_07_test_bot',
  telegramWebhookSecret: 'h2-ux-07-webhook-secret',
  sessionSecret: 'h2-ux-07-test-secret-0000000000000000000000000000000000000000000',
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
  return `h2-ux-07-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createUser(
  db: Db,
  keyPrefix: string,
  options: { dailyMinutes?: number; timeZone?: string } = {},
): { userId: string; today: string; now: Date } {
  const user = upsertDevUser(db, uniqueKey(keyPrefix), 'H2 UX 07');
  acceptPrivacy(db, user.user.id, 'test');
  const now = new Date();
  const timeZone = options.timeZone ?? 'UTC';
  const today = localDate(now, timeZone);
  run(
    db,
    "UPDATE profiles SET timezone = ?, daily_minutes = ?, onboarding_completed_at = ?, constraints_json = ? WHERE user_id = ?",
    [timeZone, options.dailyMinutes ?? 90, nowIso(), JSON.stringify({ limitations: ['none'], excludedExerciseIds: [] }), user.user.id],
  );
  return { userId: user.user.id, today, now };
}

function moveInstancesToPast(
  db: Db,
  userId: string,
  count: number,
  today: string,
  status: 'scheduled' | 'completed' = 'completed',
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

function setupProgramUser(
  db: Db,
  keyPrefix: string,
  options: { dailyMinutes?: number; timeZone?: string } = {},
): { userId: string; today: string; now: Date; taskInstanceId: string } {
  const { userId, today, now } = createUser(db, keyPrefix, options);
  generateProgram(db, userId, {
    budgetMinutes: 30,
    priorities: ['intellectual', 'physical'],
    startDate: today,
    effectiveFrom: today,
    changeReason: 'H2-UX-07 test seed',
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
  return { userId, today, now, taskInstanceId: rows[0].id };
}

function insertSafeDays(
  db: Db,
  userId: string,
  days: Array<{ date: string; time?: string }>,
): void {
  for (const day of days) {
    const iso = `${day.date}T${day.time ?? '10:00:00'}.000Z`;
    insertRawMeasurement(db, userId, 'P-SLEEP-HOURS', 7.5, iso);
    insertRawMeasurement(db, userId, 'P-SLEEP-QUALITY', 8, iso);
    insertRawMeasurement(db, userId, 'S05', 3, iso);
  }
}

describe('H2-UX-07 service regressions', () => {
  it('R24: rejects legacy JWTs without the new session and Telegram claims', async () => {
    const secret = 'h2-ux-07-token-secret-0000000000000000000000000000000000000000000';
    const legacy = await new SignJWT({ role: 'user' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('legacy-user')
      .setIssuedAt()
      .setExpirationTime('30d')
      .sign(new TextEncoder().encode(secret));
    await expect(verifySessionToken(legacy, secret)).resolves.toBeNull();

    const noTelegramClaim = await new SignJWT({ role: 'user', ses: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('legacy-user')
      .setIssuedAt()
      .setExpirationTime('30d')
      .sign(new TextEncoder().encode(secret));
    await expect(verifySessionToken(noTelegramClaim, secret)).resolves.toBeNull();

    const badTelegramClaim = await new SignJWT({ role: 'user', ses: 0, tg: 'not-a-number' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('legacy-user')
      .setIssuedAt()
      .setExpirationTime('30d')
      .sign(new TextEncoder().encode(secret));
    await expect(verifySessionToken(badTelegramClaim, secret)).resolves.toBeNull();

    const fresh = await signSessionToken('new-user', secret, { sessionVersion: 3, telegramUserId: 770001 });
    await expect(verifySessionToken(fresh, secret)).resolves.toEqual({
      userId: 'new-user',
      sessionVersion: 3,
      telegramUserId: 770001,
    });
    const freshDev = await signSessionToken('new-dev-user', secret, { sessionVersion: 0, telegramUserId: null });
    await expect(verifySessionToken(freshDev, secret)).resolves.toEqual({
      userId: 'new-dev-user',
      sessionVersion: 0,
      telegramUserId: null,
    });
  });

  it('R26: an adverse measurement stops an already accepted future load increase and asks for a fresh decision', () => {
    const db = freshDb();
    try {
      const { userId, today, now } = setupProgramUser(db, 'r26');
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
      const program = getProgramRow(db, userId)!;
      const pendingVersion = versionEffectiveOn(db, program.id, addDays(today, 1))!;
      expect(pendingVersion.version).toBe(2);
      expect(parseProgramContent(pendingVersion).budgetMinutes).toBe(45);
      expect(pendingVersion.effective_from).toBe(addDays(today, 1));

      insertMeasurement(db, {
        userId,
        metricId: 'S05',
        value: 9,
        measuredAt: now.toISOString(),
        source: 'test',
      });

      const after = getProgramRow(db, userId)!;
      const latest = get<{ id: string; version: number; created_by: string; effective_from: string; content_json: string }>(
        db,
        'SELECT * FROM program_versions WHERE program_id = ? ORDER BY version DESC LIMIT 1',
        [program.id],
      )!;
      expect(latest.version).toBe(3);
      expect(latest.created_by).toBe('system');
      expect(latest.effective_from).toBe(addDays(today, 1));
      expect(JSON.parse(latest.content_json).budgetMinutes).toBe(30);
      expect(after.active_version_id).toBe(latest.id);
      expect(versionEffectiveOn(db, program.id, addDays(today, 1))?.id).toBe(latest.id);

      expect(get<{ status: string }>(db, 'SELECT status FROM recommendations WHERE id = ?', [increase!.id])?.status)
        .toBe('expired');

      const notification = get<{ title: string; body: string }>(
        db,
        "SELECT title, body FROM notifications WHERE user_id = ? AND dedupe_key = ?",
        [userId, `adaptation-paused:${pendingVersion.id}`],
      );
      expect(notification?.title).toContain('приостановлено');
      expect(notification?.body).toContain('30');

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

  it('R27: a normal evening value does not hide an adverse morning value of the same day', () => {
    const db = freshDb();
    try {
      const { userId, today } = setupProgramUser(db, 'r27-hidden');
      const evalNow = new Date(`${today}T23:59:00.000Z`);
      insertSafeDays(db, userId, [
        { date: today, time: '10:00:00' },
        { date: addDays(today, -1), time: '10:00:00' },
        { date: addDays(today, -2), time: '10:00:00' },
      ]);
      // Same local day: adverse morning fatigue, normal evening fatigue.
      insertRawMeasurement(db, userId, 'S05', 9, `${today}T08:00:00.000Z`);
      insertRawMeasurement(db, userId, 'S05', 2, `${today}T18:00:00.000Z`);

      const candidate = evaluateAdaptationSuggestion(db, userId, evalNow);
      expect(candidate?.type).toBe('recovery');
      expect(candidate?.explanation.observationCounts).toEqual({ sleepDuration: 3, sleepQuality: 3, fatigue: 3 });
      expect((candidate?.explanation.adverseSignals as Record<string, boolean>).fatigue).toBe(true);
      expect(candidate?.explanation.latestFatigue).toBe(2);
    } finally {
      db.close();
    }
  });

  it('R27: future timestamps inside the current local day are excluded from the calculation', () => {
    const db = freshDb();
    try {
      const { userId, today } = setupProgramUser(db, 'r27-future');
      insertSafeDays(db, userId, [
        { date: today, time: '06:00:00' },
        { date: addDays(today, -1), time: '10:00:00' },
        { date: addDays(today, -2), time: '10:00:00' },
      ]);
      insertRawMeasurement(db, userId, 'S05', 9, `${today}T22:00:00.000Z`);

      const midday = evaluateAdaptationSuggestion(db, userId, new Date(`${today}T12:00:00.000Z`));
      expect(midday?.type).toBe('increase_challenge');
      expect((midday?.explanation.adverseSignals as Record<string, boolean>).fatigue).toBe(false);
      expect(midday?.explanation.observationCounts).toEqual({ sleepDuration: 3, sleepQuality: 3, fatigue: 3 });

      const evening = evaluateAdaptationSuggestion(db, userId, new Date(`${today}T23:00:00.000Z`));
      expect(evening?.type).toBe('recovery');
      expect((evening?.explanation.adverseSignals as Record<string, boolean>).fatigue).toBe(true);
    } finally {
      db.close();
    }
  });

  it('R27: date-only measurements keep the requested local calendar day in UTC+14, UTC+10 and UTC−12', () => {
    for (const timeZone of ['Pacific/Kiritimati', 'Asia/Vladivostok', 'Etc/GMT+12']) {
      const db = freshDb();
      try {
        const { userId, today } = setupProgramUser(db, 'r27-tz', { timeZone });
        for (const offset of [0, 1, 2]) {
          const day = addDays(today, -offset);
          for (const [metricId, value] of [
            ['P-SLEEP-HOURS', 7.5],
            ['P-SLEEP-QUALITY', 8],
            ['S05', 3],
          ] as const) {
            insertMeasurement(db, {
              userId,
              metricId,
              value,
              measuredAt: day,
              source: 'test',
            });
          }
        }
        const candidate = evaluateAdaptationSuggestion(db, userId, new Date());
        expect(candidate?.type, timeZone).toBe('increase_challenge');
        expect(candidate?.explanation.observationCounts, timeZone).toEqual({
          sleepDuration: 3,
          sleepQuality: 3,
          fatigue: 3,
        });
        expect(localDate(new Date(normalizeMeasuredAt(today, timeZone)), timeZone)).toBe(today);
        expect(() => normalizeMeasuredAt(addDays(today, 1), timeZone)).toThrow();
      } finally {
        db.close();
      }
    }
  });

  it('R28: the shared replan budget rule keeps the planned budget and clamps it to the profile cap', () => {
    expect(proposedReplanBudget(50, 60)).toBe(50);
    expect(proposedReplanBudget(60, 60)).toBe(60);
    expect(proposedReplanBudget(60, 30)).toBe(30);
    expect(proposedReplanBudget(60, 240)).toBe(60);
    expect(proposedReplanBudget(10, 60)).toBe(15);
    expect(proposedReplanBudget(300, 240)).toBe(240);
  });
});

describe('H2-UX-07 upgrade and API regressions', () => {
  let app: FastifyInstance;
  let sequence = 0;

  async function newUser(
    prefix: string,
    target: FastifyInstance = app,
  ): Promise<{ token: string; headers: Record<string, string>; devKey: string }> {
    sequence += 1;
    const devKey = `h2-ux-07-api-${prefix}-${Date.now()}-${sequence}`.slice(0, 120);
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
      primaryGoal: 'Проверить согласованность бюджета и ограничений',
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
      { ...baseOverrides, telegramBotToken: 'h2-ux-07-bot-token' },
      { skipScheduler: true },
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('R24: a database upgraded from 001 rejects old-format JWTs and binds new Telegram sessions to initData', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'h2-ux-07-upgrade-'));
    const databasePath = join(dir, 'upgrade.db');
    const secret = 'h2-ux-07-upgrade-secret-000000000000000000000000000000000000000000';
    const legacy = openDatabase(databasePath);
    try {
      legacy.exec('CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);');
      legacy.exec(readFileSync(resolve(process.cwd(), 'migrations', '001_init.sql'), 'utf8'));
      run(legacy, 'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', ['001_init.sql', nowIso()]);
      run(
        legacy,
        `INSERT INTO users (id, telegram_user_id, telegram_chat_id, first_name, language_code, created_at)
         VALUES (?, ?, ?, ?, 'ru', ?)`,
        ['legacy-telegram-user', 770001, 770001, 'Legacy', nowIso()],
      );
    } finally {
      legacy.close();
    }

    const upgraded = await buildApp(
      {
        ...baseOverrides,
        databasePath,
        sessionSecret: secret,
        telegramBotToken: 'h2-ux-07-bot-token',
      },
      { skipScheduler: true },
    );
    try {
      const initData = createTestTelegramInitData('h2-ux-07-bot-token', { id: 770001, first_name: 'Legacy' });
      const legacyToken = await new SignJWT({ role: 'user' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject('legacy-telegram-user')
        .setIssuedAt()
        .setExpirationTime('30d')
        .sign(new TextEncoder().encode(secret));
      const legacyRequest = await upgraded.inject({
        method: 'GET',
        url: '/api/me',
        headers: { authorization: `Bearer ${legacyToken}`, 'x-telegram-init-data': initData },
      });
      expect(legacyRequest.statusCode).toBe(401);
      expect(legacyRequest.json().error.code).toBe('INVALID_SESSION');

      const login = await upgraded.inject({
        method: 'POST',
        url: '/api/auth/telegram',
        payload: { initData, acceptPrivacy: true },
      });
      expect(login.statusCode, JSON.stringify(login.json())).toBe(200);
      const freshToken = login.json().token as string;
      const freshWithIdentity = await upgraded.inject({
        method: 'GET',
        url: '/api/me',
        headers: { authorization: `Bearer ${freshToken}`, 'x-telegram-init-data': initData },
      });
      expect(freshWithIdentity.statusCode, JSON.stringify(freshWithIdentity.json())).toBe(200);
      const freshWithoutIdentity = await upgraded.inject({
        method: 'GET',
        url: '/api/me',
        headers: { authorization: `Bearer ${freshToken}` },
      });
      expect(freshWithoutIdentity.statusCode).toBe(401);
      expect(freshWithoutIdentity.json().error.code).toBe('TELEGRAM_IDENTITY_REQUIRED');
    } finally {
      await upgraded.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('R25: AI consent through settings/chat requires the current recipient and consent version; revocation stays possible', async () => {
    const aiOverrides = {
      ...baseOverrides,
      telegramBotToken: '',
      aiProvider: 'openai' as const,
      aiBaseUrl: 'http://127.0.0.1:9/v1',
      aiModel: 'h2-ux-07-model',
      aiApiKey: 'h2-ux-07-test-key',
    };
    const aiApp = await buildApp(aiOverrides, { skipScheduler: true });
    try {
      const config = loadConfig(aiOverrides);
      const recipient = aiRecipientKey(config);
      const { headers } = await newUser('ai-settings', aiApp);

      const bare = await aiApp.inject({
        method: 'POST',
        url: '/api/me/ai-consent',
        headers,
        payload: { allowed: true },
      });
      expect(bare.statusCode).toBe(400);
      expect(bare.json().error.code).toBe('AI_CONSENT_RECIPIENT_CHANGED');

      const wrongRecipient = await aiApp.inject({
        method: 'POST',
        url: '/api/me/ai-consent',
        headers,
        payload: { allowed: true, recipient: 'old-recipient', consentVersion: AI_CONSENT_VERSION },
      });
      expect(wrongRecipient.statusCode).toBe(400);
      expect(wrongRecipient.json().error.code).toBe('AI_CONSENT_RECIPIENT_CHANGED');

      const wrongVersion = await aiApp.inject({
        method: 'POST',
        url: '/api/me/ai-consent',
        headers,
        payload: { allowed: true, recipient, consentVersion: 'old-version' },
      });
      expect(wrongVersion.statusCode).toBe(400);
      expect(wrongVersion.json().error.code).toBe('AI_CONSENT_RECIPIENT_CHANGED');

      const granted = await aiApp.inject({
        method: 'POST',
        url: '/api/me/ai-consent',
        headers,
        payload: { allowed: true, recipient, consentVersion: AI_CONSENT_VERSION },
      });
      expect(granted.statusCode, JSON.stringify(granted.json())).toBe(200);
      expect(granted.json().aiProcessingAllowed).toBe(true);
      const status = await aiApp.inject({ method: 'GET', url: '/api/ai/status', headers });
      expect(status.json().hasConsent).toBe(true);
      expect(status.json().recipientKey).toBe(recipient);

      const revoked = await aiApp.inject({
        method: 'POST',
        url: '/api/me/ai-consent',
        headers,
        payload: { allowed: false },
      });
      expect(revoked.statusCode, JSON.stringify(revoked.json())).toBe(200);
      expect(revoked.json().aiProcessingAllowed).toBe(false);
      const afterRevoke = await aiApp.inject({ method: 'GET', url: '/api/me', headers });
      expect(afterRevoke.json().consents.aiProcessing).toBe(false);
    } finally {
      await aiApp.close();
    }
  });

  it('R28: /api/program separates the effective and planned budgets; replan uses the same computed value', async () => {
    const { headers } = await newUser('planned-budget');
    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers,
      payload: onboardingPayload({ dailyMinutes: 60 }),
    });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);

    const patched = await app.inject({
      method: 'PATCH',
      url: '/api/me',
      headers,
      payload: { dailyMinutes: 30 },
    });
    expect(patched.statusCode, JSON.stringify(patched.json())).toBe(200);

    const before = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(before.statusCode, JSON.stringify(before.json())).toBe(200);
    expect(before.json().budgetMinutes).toBe(60);
    expect(before.json().plannedBudgetMinutes).toBe(30);
    expect(before.json().pendingVersion).toBeNull();

    const replan = await app.inject({
      method: 'POST',
      url: '/api/program/replan',
      headers,
      payload: { confirm: true, limitations: ['no_public_exposure'] },
    });
    expect(replan.statusCode, JSON.stringify(replan.json())).toBe(200);

    const today = localDate(new Date(), 'UTC');
    const tomorrow = addDays(today, 1);
    const after = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(after.statusCode, JSON.stringify(after.json())).toBe(200);
    expect(after.json().program.version).toBe(1);
    expect(after.json().budgetMinutes).toBe(60);
    expect(after.json().plannedBudgetMinutes).toBe(30);
    expect(after.json().pendingVersion?.version).toBe(2);
    expect(after.json().pendingVersion?.budgetMinutes).toBe(30);

    const future = await app.inject({ method: 'GET', url: `/api/program?date=${tomorrow}`, headers });
    expect(future.statusCode, JSON.stringify(future.json())).toBe(200);
    expect(future.json().program.version).toBe(2);
    expect(future.json().budgetMinutes).toBe(30);
    expect(future.json().plannedBudgetMinutes).toBe(30);
  });

  it('R29: limitations apply immediately, the week is assembled per day and paused items are marked', async () => {
    const { headers } = await newUser('transition-week');
    const onboarding = await app.inject({
      method: 'POST',
      url: '/api/onboarding',
      headers,
      payload: onboardingPayload(),
    });
    expect(onboarding.statusCode, JSON.stringify(onboarding.json())).toBe(201);
    const today = localDate(new Date(), 'UTC');
    const tomorrow = addDays(today, 1);

    const replan = await app.inject({
      method: 'POST',
      url: '/api/program/replan',
      headers,
      payload: { confirm: true, limitations: ['mental_crisis'] },
    });
    expect(replan.statusCode, JSON.stringify(replan.json())).toBe(200);

    const current = await app.inject({ method: 'GET', url: '/api/program', headers });
    expect(current.statusCode, JSON.stringify(current.json())).toBe(200);
    expect(current.json().limitations).toContain('mental_crisis');
    expect(current.json().blockedDirections.some((item: any) => item.directionId === 'psychological')).toBe(true);
    const days = current.json().currentWeek.days as Array<{
      date: string;
      version: number;
      items: Array<{ exerciseId: string; paused: boolean }>;
    }>;
    expect(days.length).toBeGreaterThanOrEqual(1);
    expect(days.every((day) => typeof day.date === 'string' && typeof day.version === 'number')).toBe(true);
    expect(days.every((day) => day.items.every((item) => typeof item.paused === 'boolean'))).toBe(true);
    const todayPlan = days.find((day) => day.date === today);
    expect(todayPlan?.version).toBe(1);
    const tomorrowInCurrentWeek = days.find((day) => day.date === tomorrow);
    if (tomorrowInCurrentWeek) expect(tomorrowInCurrentWeek.version).toBe(2);

    const future = await app.inject({ method: 'GET', url: `/api/program?date=${tomorrow}`, headers });
    const futureDays = future.json().currentWeek.days as Array<{ date: string; version: number }>;
    const tomorrowDay = futureDays.find((day) => day.date === tomorrow);
    expect(tomorrowDay?.version).toBe(2);
    expect(futureDays.filter((day) => day.date >= tomorrow).every((day) => day.version === 2)).toBe(true);
    expect(future.json().limitations).toContain('mental_crisis');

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
    const cancel = await app.inject({
      method: 'POST',
      url: `/api/tasks/instances/${target!.id}/cancel`,
      headers,
    });
    expect(cancel.statusCode, JSON.stringify(cancel.json())).toBe(200);

    const afterCancel = await app.inject({ method: 'GET', url: '/api/program', headers });
    const afterDays = afterCancel.json().currentWeek.days as Array<{
      date: string;
      totalMinutes: number;
      plannedTotalMinutes: number;
      pausedMinutes: number;
      items: Array<{ exerciseId: string; minutes: number; paused: boolean }>;
    }>;
    const afterToday = afterDays.find((day) => day.date === today)!;
    const pausedItem = afterToday.items.find((item) => item.exerciseId === target!.exercise!.id);
    expect(pausedItem?.paused).toBe(true);
    expect(afterToday.pausedMinutes).toBeGreaterThanOrEqual(pausedItem!.minutes);
    expect(afterToday.totalMinutes).toBe(afterToday.plannedTotalMinutes - afterToday.pausedMinutes);
  });
});
