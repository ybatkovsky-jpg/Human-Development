import { createHash } from 'node:crypto';
import { get, run, type Db } from '../db/client.js';
import { newId, nowIso, parseJson } from '../utils.js';
import { AI_CONSENT_VERSION, PRIVACY_VERSION, TERMS_VERSION } from '../../shared/legal.js';
import type { AppConfig } from '../config.js';
import { aiRecipientKey } from './ai-recipient.js';

export interface UserRow {
  id: string;
  telegram_user_id: number | null;
  telegram_chat_id: number | null;
  dev_auth_key: string | null;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  language_code: string;
  session_version: number;
  created_at: string;
  last_login_at: string | null;
}

export interface ProfileRow {
  user_id: string;
  display_name: string | null;
  timezone: string;
  daily_minutes: number;
  theme: string;
  onboarding_completed_at: string | null;
  consents_json: string;
  constraints_json: string;
  interests_json: string;
  notification_prefs_json: string;
  created_at: string;
  updated_at: string;
}

export interface AuthUser {
  id: string;
  isDev: boolean;
  telegramUserId: number | null;
  displayName: string;
}

export interface UserProfileBundle {
  user: AuthUser;
  profile: ProfileRow;
  rawUser: UserRow;
}

export function toAuthUser(user: UserRow, profile: ProfileRow): AuthUser {
  const fallback = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
  return {
    id: user.id,
    isDev: Boolean(user.dev_auth_key),
    telegramUserId: user.telegram_user_id,
    displayName: profile.display_name || fallback || 'Пользователь',
  };
}

export function upsertTelegramUser(
  db: Db,
  telegram: { id: number; first_name: string; last_name?: string; username?: string; language_code?: string },
): { user: UserRow; profile: ProfileRow; isNew: boolean } {
  const now = nowIso();
  const existing = get<UserRow>(db, 'SELECT * FROM users WHERE telegram_user_id = ?', [telegram.id]);
  let userId: string;
  let isNew = false;
  if (existing) {
    userId = existing.id;
    run(
      db,
      `UPDATE users SET username = ?, first_name = ?, last_name = ?, language_code = ?, last_login_at = ? WHERE id = ?`,
      [
        telegram.username ?? null,
        telegram.first_name,
        telegram.last_name ?? null,
        telegram.language_code ?? 'ru',
        now,
        userId,
      ],
    );
  } else {
    userId = newId();
    isNew = true;
    run(
      db,
      `INSERT INTO users (id, telegram_user_id, telegram_chat_id, username, first_name, last_name, language_code, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        telegram.id,
        telegram.id,
        telegram.username ?? null,
        telegram.first_name,
        telegram.last_name ?? null,
        telegram.language_code ?? 'ru',
        now,
        now,
      ],
    );
  }
  const profile = ensureProfile(db, userId, [telegram.first_name, telegram.last_name].filter(Boolean).join(' ').trim() || null);
  return { user: get<UserRow>(db, 'SELECT * FROM users WHERE id = ?', [userId])!, profile, isNew };
}

function hashDevKey(devKey: string): string {
  return createHash('sha256').update(`h2-dev:${devKey}`).digest('hex');
}

export function upsertDevUser(
  db: Db,
  devKey: string,
  displayName?: string,
): { user: UserRow; profile: ProfileRow; isNew: boolean } {
  if (devKey.length < 12 || devKey.length > 256) {
    throw new Error('devKey must be 12–256 characters');
  }
  const keyHash = hashDevKey(devKey);
  const now = nowIso();
  const existing = get<UserRow>(db, 'SELECT * FROM users WHERE dev_auth_key = ?', [keyHash]);
  let userId: string;
  let isNew = false;
  if (existing) {
    userId = existing.id;
    run(db, 'UPDATE users SET last_login_at = ? WHERE id = ?', [now, userId]);
  } else {
    userId = newId();
    isNew = true;
    run(
      db,
      `INSERT INTO users (id, dev_auth_key, first_name, language_code, created_at, last_login_at)
       VALUES (?, ?, ?, 'ru', ?, ?)`,
      [userId, keyHash, displayName?.trim() || 'Локальный пользователь', now, now],
    );
  }
  const profile = ensureProfile(db, userId, displayName?.trim() || null);
  return { user: get<UserRow>(db, 'SELECT * FROM users WHERE id = ?', [userId])!, profile, isNew };
}

export function ensureProfile(db: Db, userId: string, displayName?: string | null): ProfileRow {
  const now = nowIso();
  run(
    db,
    `INSERT OR IGNORE INTO profiles (user_id, display_name, timezone, daily_minutes, theme, created_at, updated_at)
     VALUES (?, ?, 'UTC', 60, 'system', ?, ?)`,
    [userId, displayName ?? null, now, now],
  );
  if (displayName) {
    run(
      db,
      `UPDATE profiles SET display_name = COALESCE(display_name, ?), updated_at = ? WHERE user_id = ?`,
      [displayName, now, userId],
    );
  }
  return get<ProfileRow>(db, 'SELECT * FROM profiles WHERE user_id = ?', [userId])!;
}

export function getUserProfile(db: Db, userId: string): UserProfileBundle | undefined {
  const rawUser = get<UserRow>(db, 'SELECT * FROM users WHERE id = ?', [userId]);
  if (!rawUser) return undefined;
  const profile = ensureProfile(db, userId);
  return { user: toAuthUser(rawUser, profile), profile, rawUser };
}

export function acceptPrivacy(db: Db, userId: string, source: string): void {
  const profile = ensureProfile(db, userId);
  const consents = parseJson<Record<string, unknown>>(profile.consents_json, {});
  consents.privacyAcceptedAt = nowIso();
  consents.privacyVersion = PRIVACY_VERSION;
  consents.termsVersion = TERMS_VERSION;
  consents.privacySource = source;
  run(db, 'UPDATE profiles SET consents_json = ?, updated_at = ? WHERE user_id = ?', [
    JSON.stringify(consents),
    nowIso(),
    userId,
  ]);
}

export function hasPrivacyConsent(profile: ProfileRow): boolean {
  const consents = parseJson<Record<string, unknown>>(profile.consents_json, {});
  return Boolean(consents.privacyAcceptedAt);
}

export function hasAiConsent(profile: ProfileRow, config: AppConfig): boolean {
  const consents = parseJson<{ ai?: { processingAllowed?: boolean; version?: string; recipient?: string } }>(profile.consents_json, {});
  return Boolean(
    config.aiConfigured
    && consents.ai?.processingAllowed
    && consents.ai.version === AI_CONSENT_VERSION
    && consents.ai.recipient === aiRecipientKey(config),
  );
}

export function updateProfile(db: Db, userId: string, patch: Record<string, unknown>): ProfileRow {
  ensureProfile(db, userId);
  const allowed = new Set([
    'display_name',
    'timezone',
    'daily_minutes',
    'theme',
    'constraints_json',
    'interests_json',
    'notification_prefs_json',
    'consents_json',
  ]);
  const fields: string[] = [];
  const params: Array<string | number | null> = [];
  for (const [key, value] of Object.entries(patch)) {
    if (!allowed.has(key)) continue;
    if (key === 'display_name' && typeof value === 'string') {
      fields.push('display_name = ?');
      params.push(value.trim().slice(0, 120));
    } else if (key === 'timezone' && typeof value === 'string') {
      fields.push('timezone = ?');
      params.push(value);
    } else if (key === 'daily_minutes' && typeof value === 'number') {
      fields.push('daily_minutes = ?');
      params.push(Math.max(15, Math.min(240, Math.round(value))));
    } else if (key === 'theme' && (value === 'light' || value === 'dark' || value === 'system')) {
      fields.push('theme = ?');
      params.push(value);
    } else if (
      (key === 'constraints_json' || key === 'interests_json' || key === 'notification_prefs_json' || key === 'consents_json') &&
      typeof value === 'string'
    ) {
      fields.push(`${key} = ?`);
      params.push(value);
    }
  }
  if (fields.length > 0) {
    params.push(nowIso(), userId);
    run(db, `UPDATE profiles SET ${fields.join(', ')}, updated_at = ? WHERE user_id = ?`, params);
  }
  return ensureProfile(db, userId);
}

export function getProfileByUserId(db: Db, userId: string): ProfileRow | undefined {
  return get<ProfileRow>(db, 'SELECT * FROM profiles WHERE user_id = ?', [userId]);
}

export function markOnboardingComplete(db: Db, userId: string): void {
  const now = nowIso();
  run(db, 'UPDATE profiles SET onboarding_completed_at = ?, updated_at = ? WHERE user_id = ?', [now, now, userId]);
}

export function countTelegramChat(db: Db, userId: string): number | null {
  const row = get<{ telegram_chat_id: number | null }>(db, 'SELECT telegram_chat_id FROM users WHERE id = ?', [userId]);
  return row?.telegram_chat_id ?? null;
}
