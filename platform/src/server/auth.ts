import { createHmac, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { ApiError, unauthorized } from './errors.js';

export interface TelegramUserPayload {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
}

export interface VerifiedTelegramInitData {
  user: TelegramUserPayload;
  authDate: Date;
  startParam: string | null;
}

export interface SessionTokenClaims {
  userId: string;
  sessionVersion: number;
  telegramUserId: number | null;
}

export async function signSessionToken(
  userId: string,
  secret: string,
  options: { sessionVersion?: number; telegramUserId?: number | null } = {},
): Promise<string> {
  return await new SignJWT({
    role: 'user',
    ses: options.sessionVersion ?? 0,
    tg: options.telegramUserId ?? null,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(new TextEncoder().encode(secret));
}

export async function verifySessionToken(token: string, secret: string): Promise<SessionTokenClaims | null> {
  try {
    const result = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ['HS256'] });
    const payload = result.payload;
    const userId = typeof payload.sub === 'string' ? payload.sub : null;
    if (!userId) return null;
    // Tokens issued before H2-UX-06 have neither `ses` nor `tg`. Treating the
    // missing claims as 0/null would let a legacy Telegram JWT bypass the
    // server-side identity binding, so such tokens are rejected outright and
    // the user has to sign in again.
    const rawVersion = payload.ses;
    if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 0) return null;
    if (!('tg' in payload)) return null;
    const rawTelegram = payload.tg;
    if (rawTelegram !== null && !(typeof rawTelegram === 'number' && Number.isSafeInteger(rawTelegram))) return null;
    return { userId, sessionVersion: rawVersion, telegramUserId: rawTelegram };
  } catch {
    return null;
  }
}

export function parseBearer(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (!token || scheme?.toLowerCase() !== 'bearer') return null;
  return token;
}

export function verifyTelegramInitData(
  initData: string,
  botToken: string,
  options: { maxAgeSeconds?: number; now?: Date } = {},
): VerifiedTelegramInitData {
  if (!botToken) {
    throw new ApiError(503, 'TELEGRAM_NOT_CONFIGURED', 'Telegram-авторизация не настроена: отсутствует токен бота');
  }
  if (!initData || initData.length > 8192) {
    throw unauthorized('Некорректные данные Telegram', 'INVALID_TELEGRAM_DATA');
  }
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) {
    throw unauthorized('В данных Telegram отсутствует корректная подпись', 'INVALID_TELEGRAM_DATA');
  }
  const authDateSeconds = Number(params.get('auth_date'));
  const nowMs = (options.now ?? new Date()).getTime();
  const maxAge = options.maxAgeSeconds ?? 86_400;
  if (!Number.isFinite(authDateSeconds) || authDateSeconds <= 0) {
    throw unauthorized('В данных Telegram нет корректной даты авторизации', 'INVALID_TELEGRAM_DATA');
  }
  const ageMs = nowMs - authDateSeconds * 1000;
  if (ageMs > maxAge * 1000 || ageMs < -300_000) {
    throw unauthorized('Сессия Telegram устарела; откройте приложение заново', 'TELEGRAM_AUTH_EXPIRED');
  }

  const pairs: Array<[string, string]> = [];
  for (const [key, value] of params.entries()) {
    if (key === 'hash') continue;
    pairs.push([key, value]);
  }
  pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.map(([key, value]) => `${key}=${value}`).join('\n');
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  const actual = hash.toLowerCase();
  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(actual, 'hex');
  if (expectedBuffer.length !== actualBuffer.length || !timingSafeEqual(expectedBuffer, actualBuffer)) {
    throw unauthorized('Подпись Telegram не прошла проверку', 'INVALID_TELEGRAM_DATA');
  }

  const userRaw = params.get('user');
  if (!userRaw) throw unauthorized('В данных Telegram отсутствует пользователь', 'INVALID_TELEGRAM_DATA');
  let user: TelegramUserPayload;
  try {
    user = JSON.parse(userRaw) as TelegramUserPayload;
  } catch {
    throw unauthorized('Не удалось разобрать пользователя Telegram', 'INVALID_TELEGRAM_DATA');
  }
  if (!user || typeof user.id !== 'number' || !Number.isSafeInteger(user.id) || !user.first_name) {
    throw unauthorized('Некорректный пользователь Telegram', 'INVALID_TELEGRAM_DATA');
  }

  return {
    user,
    authDate: new Date(authDateSeconds * 1000),
    startParam: params.get('start_param') || null,
  };
}

/**
 * Builds a valid initData string for local protocol tests. This is deliberately
 * exported only from the server module and never exposed by the API.
 */
export function createTestTelegramInitData(
  botToken: string,
  user: TelegramUserPayload,
  options: { authDate?: number; startParam?: string; extra?: Record<string, string> } = {},
): string {
  const params = new URLSearchParams();
  params.set('auth_date', String(options.authDate ?? Math.floor(Date.now() / 1000)));
  params.set('query_id', 'AAHdF6IQAAAAAN0XohDhrOrc');
  params.set('user', JSON.stringify(user));
  if (options.startParam) params.set('start_param', options.startParam);
  for (const [key, value] of Object.entries(options.extra ?? {})) params.set(key, value);
  const pairs = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = createHmac('sha256', secretKey).update(pairs.map(([key, value]) => `${key}=${value}`).join('\n')).digest('hex');
  params.set('hash', hash);
  return params.toString();
}
