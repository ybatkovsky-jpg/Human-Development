import { randomUUID } from 'node:crypto';

export function newId(): string {
  return randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function localDate(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value;
    const year = get('year');
    const month = get('month');
    const day = get('day');
    if (!year || !month || !day) throw new Error('missing date part');
    return `${year}-${month}-${day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function localTimeParts(date: Date, timeZone: string): { date: string; hour: number; weekday: number } {
  const dateString = localDate(date, timeZone);
  let hour: number;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hourValue = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
    hour = Number.isFinite(hourValue) ? hourValue % 24 : 0;
  } catch {
    hour = date.getUTCHours();
  }
  const weekday = new Date(`${dateString}T00:00:00Z`).getUTCDay();
  return { date: dateString, hour, weekday };
}

export function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function addDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? '0');
  const localAsUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return localAsUtc - instant.getTime();
}

/**
 * Returns the UTC instant for a wall-clock date/time in an IANA time zone.
 * Used for date-only user input so that "2026-12-31" stays 2026-12-31 in the
 * user's local calendar even for UTC+14 or UTC−12.
 */
export function zonedDateTimeToUtc(
  dateString: string,
  time: { hour: number; minute?: number; second?: number },
  timeZone: string,
): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  const minute = time.minute ?? 0;
  const second = time.second ?? 0;
  const targetLocalAsUtc = Date.UTC(year, month - 1, day, time.hour, minute, second);
  let guess = targetLocalAsUtc;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const offset = timeZoneOffsetMs(new Date(guess), timeZone);
    const next = targetLocalAsUtc - offset;
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function startOfWeek(dateString: string): string {
  const date = new Date(`${dateString}T00:00:00Z`);
  const day = date.getUTCDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  date.setUTCDate(date.getUTCDate() + diff);
  return date.toISOString().slice(0, 10);
}

export function monthBounds(dateString: string): { from: string; to: string } {
  const [year, month] = dateString.split('-').map(Number);
  const first = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: first, to: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}` };
}

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export function choose<T>(items: T[], seed: number): T | undefined {
  if (items.length === 0) return undefined;
  const index = Math.abs(seed) % items.length;
  return items[index];
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function excerpt(value: string, maxLength = 800): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}…`;
}
