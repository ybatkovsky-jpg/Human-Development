import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { get, openDatabase, run } from '../src/server/db/client.js';
import type { Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import { insertMeasurement, normalizeMeasuredAt } from '../src/server/routes/measurements.js';
import { acceptPrivacy, upsertDevUser } from '../src/server/services/users.js';
import { addDays, localDate, nowIso, zonedDateTimeToUtc } from '../src/server/utils.js';

function freshDbWithUser(timeZone: string): { db: Db; userId: string } {
  const db = openDatabase(':memory:');
  runMigrations(db, resolve(process.cwd(), 'migrations'));
  seedCatalog(db, resolve(process.cwd(), 'data'));
  const user = upsertDevUser(
    db,
    `h2-ux-09-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    'H2 UX 09',
  );
  acceptPrivacy(db, user.user.id, 'test');
  run(db, 'UPDATE profiles SET timezone = ?, onboarding_completed_at = ? WHERE user_id = ?', [
    timeZone,
    nowIso(),
    user.user.id,
  ]);
  return { db, userId: user.user.id };
}

function expectDuplicate(action: () => unknown, label: string): void {
  let thrown: { code?: string } | null = null;
  try {
    action();
  } catch (error) {
    thrown = error as { code?: string };
  }
  expect(thrown?.code, label).toBe('DUPLICATE_MEASUREMENT');
}

describe('H2-UX-09 R35 date-only duplicate stability', () => {
  it('detects the same date-only measurement on the same day and on the next calendar day in all tested zones', () => {
    const date = '2026-06-15';
    for (const timeZone of ['UTC', 'Pacific/Kiritimati', 'Asia/Vladivostok', 'Etc/GMT+12']) {
      const { db, userId } = freshDbWithUser(timeZone);
      try {
        const morning = zonedDateTimeToUtc(date, { hour: 8 }, timeZone);
        const sameDayLate = zonedDateTimeToUtc(date, { hour: 23 }, timeZone);
        const nextDay = zonedDateTimeToUtc(addDays(date, 1), { hour: 8 }, timeZone);
        const id = insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 7.5,
          measuredAt: date,
          now: morning,
          source: 'test',
        });
        const row = get<{ measured_at: string; measured_on: string | null }>(
          db,
          'SELECT measured_at, measured_on FROM measurements WHERE id = ?',
          [id],
        )!;
        expect(row.measured_on, timeZone).toBe(date);
        expect(new Date(row.measured_at).getTime(), timeZone).toBeLessThanOrEqual(morning.getTime());
        expect(localDate(new Date(row.measured_at), timeZone), timeZone).toBe(date);

        expectDuplicate(() => insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 7.5,
          measuredAt: date,
          now: sameDayLate,
          source: 'test',
        }), `${timeZone} same day`);
        expectDuplicate(() => insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 7.5,
          measuredAt: date,
          now: nextDay,
          source: 'test',
        }), `${timeZone} next day`);

        // A different value on the same date is not a duplicate.
        expect(insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 8,
          measuredAt: date,
          now: nextDay,
          source: 'test',
        })).toBeTruthy();
        expect(get<{ count: number }>(
          db,
          "SELECT COUNT(*) AS count FROM measurements WHERE user_id = ? AND metric_id = 'P-SLEEP-HOURS' AND value = 7.5",
          [userId],
        )!.count, timeZone).toBe(1);
      } finally {
        db.close();
      }
    }
  });

  it('keeps stable duplicates across DST transitions while allowing distinct explicit timestamps', () => {
    const cases = [
      { timeZone: 'America/New_York', date: '2026-03-08' }, // spring forward
      { timeZone: 'America/New_York', date: '2026-11-01' }, // fall back
      { timeZone: 'America/Santiago', date: '2026-09-06' }, // DST boundary at local midnight
    ];
    for (const { timeZone, date } of cases) {
      const { db, userId } = freshDbWithUser(timeZone);
      try {
        const label = `${timeZone} ${date}`;
        const morning = zonedDateTimeToUtc(date, { hour: 8 }, timeZone);
        const iso = normalizeMeasuredAt(date, timeZone, morning);
        expect(new Date(iso).getTime(), label).toBeLessThanOrEqual(morning.getTime());
        expect(localDate(new Date(iso), timeZone), label).toBe(date);

        const dateOnlyId = insertMeasurement(db, {
          userId,
          metricId: 'S05',
          value: 5,
          measuredAt: date,
          now: morning,
          source: 'test',
        });
        expect(get<{ measured_on: string | null }>(
          db,
          'SELECT measured_on FROM measurements WHERE id = ?',
          [dateOnlyId],
        )!.measured_on).toBe(date);
        const nextDay = zonedDateTimeToUtc(addDays(date, 1), { hour: 8 }, timeZone);
        expectDuplicate(() => insertMeasurement(db, {
          userId,
          metricId: 'S05',
          value: 5,
          measuredAt: date,
          now: nextDay,
          source: 'test',
        }), `${label} next day`);

        // Explicit timestamps stay separate measurements even on a DST day.
        const nowAfter = zonedDateTimeToUtc(addDays(date, 2), { hour: 12 }, timeZone);
        const firstTime = new Date(morning.getTime() - 60 * 60 * 1000).toISOString();
        const secondTime = new Date(morning.getTime() - 30 * 60 * 1000).toISOString();
        const first = insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 7,
          measuredAt: firstTime,
          now: nowAfter,
          source: 'test',
        });
        const second = insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 7,
          measuredAt: secondTime,
          now: nowAfter,
          source: 'test',
        });
        expect(first, label).not.toBe(second);
        expect(get<{ measured_on: string | null }>(
          db,
          'SELECT measured_on FROM measurements WHERE id = ?',
          [first],
        )!.measured_on).toBeNull();
        expectDuplicate(() => insertMeasurement(db, {
          userId,
          metricId: 'P-SLEEP-HOURS',
          value: 7,
          measuredAt: firstTime,
          now: nowAfter,
          source: 'test',
        }), `${label} exact timed duplicate`);
      } finally {
        db.close();
      }
    }
  });
});
