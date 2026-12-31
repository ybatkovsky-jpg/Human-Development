/**
 * H2-STG-01 local preflight in production mode.
 *
 * This is NOT a staging or security acceptance: it has no real Telegram,
 * no real AI provider, no HTTPS/reverse proxy and no Docker daemon. It runs the
 * production server locally on an ephemeral port with a real file-backed
 * SQLite database, the built web assets, prod CSP/CORS settings, a signed
 * session and the HTTP API so that integration gaps not covered by unit tests
 * are exercised in the same process topology that staging will use.
 *
 * Requires `npm run build` in platform/ first.
 */
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { SignJWT } from 'jose';
import { buildApp } from '../src/server/app.js';
import { signSessionToken } from '../src/server/auth.js';
import { loadConfig } from '../src/server/config.js';
import { get, openDatabase, run } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import { acceptPrivacy, upsertDevUser } from '../src/server/services/users.js';
import { localDate, nowIso } from '../src/server/utils.js';

process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? 'silent';

interface Check {
  name: string;
  ok: boolean;
  detail?: unknown;
}

const checks: Check[] = [];
function check(name: string, condition: boolean, detail?: unknown): void {
  checks.push(detail === undefined ? { name, ok: condition } : { name, ok: condition, detail });
}

const dir = mkdtempSync(join(tmpdir(), 'human2-stg-preflight-'));
const databasePath = join(dir, 'preflight.db');
const migrationsDir = resolve(process.cwd(), 'migrations');
const seedDir = resolve(process.cwd(), 'data');
const webDistDir = resolve(process.cwd(), 'dist', 'web');
const sessionSecret = `preflight-${randomBytes(32).toString('hex')}`;

const app = await buildApp(
  loadConfig({
    nodeEnv: 'production',
    host: '127.0.0.1',
    port: 0,
    appUrl: 'http://127.0.0.1',
    sessionSecret,
    databasePath,
    migrationsDir,
    seedDir,
    webDistDir,
    allowDevAuth: false,
    telegramBotToken: '',
    telegramBotUsername: '',
    telegramWebhookSecret: '',
    telegramApiBase: 'https://api.telegram.org',
    aiProvider: 'none',
    aiBaseUrl: '',
    aiModel: '',
    aiApiKey: '',
    rateLimitDisabled: false,
    corsOrigin: '',
    schedulerEnabled: false,
    schedulerIntervalMs: 600_000,
  }),
  { skipScheduler: true },
);

try {
  if (!existsSync(join(webDistDir, 'index.html'))) {
    throw new Error('dist/web/index.html is missing. Run `npm run build` before preflight:staging.');
  }
  // A production-mode user is seeded directly: dev authentication is disabled
  // and real Telegram initData cannot be fabricated here. The signed session
  // still goes through the normal auth hook and SQLite storage.
  const seedDb = openDatabase(databasePath);
  let userId: string;
  let sessionVersion: number;
  try {
    runMigrations(seedDb, migrationsDir);
    seedCatalog(seedDb, seedDir);
    const user = upsertDevUser(seedDb, 'h2-stg-preflight-seed-user-key', 'H2 STG Preflight');
    acceptPrivacy(seedDb, user.user.id, 'preflight');
    run(
      seedDb,
      "UPDATE profiles SET timezone = 'UTC', daily_minutes = 30, onboarding_completed_at = ? WHERE user_id = ?",
      [nowIso(), user.user.id],
    );
    userId = user.user.id;
    sessionVersion = get<{ session_version: number }>(
      seedDb,
      'SELECT session_version FROM users WHERE id = ?',
      [userId],
    )!.session_version;
  } finally {
    seedDb.close();
  }

  const base = await app.listen({ host: '127.0.0.1', port: 0 });
  const token = await signSessionToken(userId, sessionSecret, { sessionVersion, telegramUserId: null });
  const authHeaders = { authorization: `Bearer ${token}` };

  async function request(path: string, init: RequestInit = {}) {
    const response = await fetch(`${base}${path}`, init);
    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // HTML/asset responses are intentionally not JSON.
    }
    return { response, text, json: json as Record<string, any> | null };
  }

  const health = await request('/api/health');
  check('health HTTP 200', health.response.status === 200, health.response.status);
  check('health status ok', health.json?.status === 'ok', health.json?.status);
  check('health database sqlite', health.json?.database === 'sqlite', health.json?.database);
  check('catalog: 7 directions', health.json?.counts?.directions === 7, health.json?.counts?.directions);
  check('catalog: 58 exercises', health.json?.counts?.exercises === 58, health.json?.counts?.exercises);
  check('catalog: 39 metrics', health.json?.counts?.metrics === 39, health.json?.counts?.metrics);

  const config = await request('/api/config');
  check('config HTTP 200', config.response.status === 200, config.response.status);
  check('config devAuthEnabled=false', config.json?.devAuthEnabled === false, config.json?.devAuthEnabled);
  check('config AI provider none', config.json?.ai?.provider === 'none' && config.json?.ai?.configured === false, config.json?.ai);
  check('config exposes no secrets', !JSON.stringify(config.json).includes(sessionSecret), 'secret not present');

  const devAuth = await request('/api/auth/dev', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ devKey: 'preflight-disabled-key-0001', acceptPrivacy: true }),
  });
  check('production dev auth disabled', devAuth.response.status === 404 && devAuth.json?.error?.code === 'DEV_AUTH_DISABLED', {
    status: devAuth.response.status,
    code: devAuth.json?.error?.code,
  });

  const anonymousMe = await request('/api/me');
  check('anonymous /api/me is 401', anonymousMe.response.status === 401, anonymousMe.response.status);
  const me = await request('/api/me', { headers: authHeaders });
  check('signed session /api/me is 200', me.response.status === 200, me.response.status);
  check('signed session belongs to seeded user', me.json?.user?.id === userId, me.json?.user?.id);

  const legacyToken = await new SignJWT({ role: 'user' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(new TextEncoder().encode(sessionSecret));
  const legacy = await request('/api/me', { headers: { authorization: `Bearer ${legacyToken}` } });
  check('legacy JWT without ses/tg is rejected', legacy.response.status === 401 && legacy.json?.error?.code === 'INVALID_SESSION', {
    status: legacy.response.status,
    code: legacy.json?.error?.code,
  });

  const program = await request('/api/program', { headers: authHeaders });
  check('authenticated /api/program is 200', program.response.status === 200, program.response.status);
  check('empty program shape is current/pending', program.json?.program === null && program.json?.pendingVersion === null, program.json);

  const today = localDate(new Date(), 'UTC');
  const measurementPayload = { metricId: 'P-SLEEP-HOURS', value: 7, measuredAt: today };
  const firstMeasurement = await request('/api/measurements', {
    method: 'POST',
    headers: { ...authHeaders, 'content-type': 'application/json' },
    body: JSON.stringify(measurementPayload),
  });
  check('measurement create is 201', firstMeasurement.response.status === 201, {
    status: firstMeasurement.response.status,
    body: firstMeasurement.json?.error ?? null,
  });
  check('new date-only measurement has measuredOn', firstMeasurement.json?.measurement?.measuredOn === today, firstMeasurement.json?.measurement?.measuredOn);
  const duplicateMeasurement = await request('/api/measurements', {
    method: 'POST',
    headers: { ...authHeaders, 'content-type': 'application/json' },
    body: JSON.stringify(measurementPayload),
  });
  check('duplicate date-only measurement is 409', duplicateMeasurement.response.status === 409 && duplicateMeasurement.json?.error?.code === 'DUPLICATE_MEASUREMENT', {
    status: duplicateMeasurement.response.status,
    code: duplicateMeasurement.json?.error?.code,
  });

  const index = await request('/');
  const csp = index.response.headers.get('content-security-policy') ?? '';
  check('index HTTP 200 html', index.response.status === 200 && (index.response.headers.get('content-type') ?? '').includes('text/html'), index.response.status);
  check('production CSP present', csp.includes("default-src 'self'"), csp);
  check('security nosniff header', index.response.headers.get('x-content-type-options') === 'nosniff', index.response.headers.get('x-content-type-options'));
  const privacy = await request('/privacy');
  check('SPA /privacy fallback is 200 html', privacy.response.status === 200 && (privacy.response.headers.get('content-type') ?? '').includes('text/html'), privacy.response.status);
  const assetMatch = index.text.match(/\/assets\/[^"']+\.js/);
  if (assetMatch) {
    const asset = await request(assetMatch[0]);
    check('built JS asset served', asset.response.status === 200, { path: assetMatch[0], status: asset.response.status, bytes: asset.text.length });
  } else {
    check('built JS asset reference present', false, 'no /assets/*.js reference in index.html');
  }

  const logout = await request('/api/auth/logout', { method: 'POST', headers: authHeaders });
  check('logout HTTP 200', logout.response.status === 200, logout.response.status);
  const afterLogout = await request('/api/me', { headers: authHeaders });
  check('old token after logout is 401 SESSION_REVOKED', afterLogout.response.status === 401 && afterLogout.json?.error?.code === 'SESSION_REVOKED', {
    status: afterLogout.response.status,
    code: afterLogout.json?.error?.code,
  });
} catch (error) {
  check('preflight completed without unexpected exception', false, error instanceof Error ? error.message : String(error));
} finally {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
}

const ok = checks.every((item) => item.ok);
console.log(JSON.stringify({
  preflight: 'H2-STG-01 local production-mode (NOT staging; no real Telegram/AI/HTTPS/Docker)',
  ok,
  node: process.version,
  environment: process.platform,
  checks,
}, null, 2));
if (!ok) process.exitCode = 1;
