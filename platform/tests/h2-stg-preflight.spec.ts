import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { all, get, openDatabase, run, type Db } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';
import { backupDatabase } from '../src/server/db/backup.js';
import { ensureTaskInstances, generateProgram } from '../src/server/services/program.js';
import { insertMeasurement } from '../src/server/routes/measurements.js';
import { acceptPrivacy, upsertDevUser } from '../src/server/services/users.js';
import { localDate, newId, nowIso } from '../src/server/utils.js';

function snapshot(db: Db) {
  const count = (table: string) => get<{ count: number }>(db, `SELECT COUNT(*) AS count FROM ${table}`)!.count;
  return {
    users: count('users'),
    profiles: count('profiles'),
    programs: count('programs'),
    programVersions: count('program_versions'),
    tasks: count('tasks'),
    taskInstances: count('task_instances'),
    taskResults: count('task_results'),
    measurements: count('measurements'),
    recommendations: count('recommendations'),
    directions: count('directions'),
    exercises: count('exercises'),
    metrics: count('metrics'),
  };
}

describe('H2-STG-01 local preflight: populated 001 database upgrade', () => {
  it('applies 002 and 003 without rewriting historical rows, detects legacy date-only duplicates and keeps backup integrity', () => {
    const dir = mkdtempSync(join(tmpdir(), 'h2-stg-preflight-'));
    const databasePath = join(dir, 'human2.db');
    const backupPath = join(dir, 'backup.db');
    const migrationsDir = resolve(process.cwd(), 'migrations');
    const seedDir = resolve(process.cwd(), 'data');
    try {
      let db = openDatabase(databasePath);
      db.exec('CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);');
      db.exec(readFileSync(join(migrationsDir, '001_init.sql'), 'utf8'));
      run(db, 'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', ['001_init.sql', nowIso()]);
      seedCatalog(db, seedDir);

      const user = upsertDevUser(db, 'h2-stg-preflight-user-key-0001', 'Staging Preflight');
      acceptPrivacy(db, user.user.id, 'preflight');
      const now = new Date();
      const today = localDate(now, 'UTC');
      run(
        db,
        "UPDATE profiles SET timezone = 'UTC', daily_minutes = 45, onboarding_completed_at = ?, constraints_json = ? WHERE user_id = ?",
        [nowIso(), JSON.stringify({ limitations: ['none'], excludedExerciseIds: [] }), user.user.id],
      );
      generateProgram(db, user.user.id, {
        budgetMinutes: 30,
        priorities: ['intellectual', 'physical'],
        startDate: today,
        effectiveFrom: today,
        changeReason: 'H2-STG-01 preflight seed',
      });
      ensureTaskInstances(db, user.user.id, { throughDays: 14, now });
      const instance = get<{ id: string }>(
        db,
        'SELECT id FROM task_instances WHERE user_id = ? ORDER BY due_date LIMIT 1',
        [user.user.id],
      )!;
      run(
        db,
        "UPDATE task_instances SET status = 'completed', progress = 100, completed_at = ?, updated_at = ? WHERE id = ?",
        [nowIso(), nowIso(), instance.id],
      );
      run(
        db,
        `INSERT INTO task_results (
           id, user_id, task_instance_id, status, note, completed_minutes, perceived_effort, difficulty,
           checklist_json, value, value_text, created_at
         ) VALUES (?, ?, ?, 'completed', 'preflight result', 10, 3, 3, '[]', NULL, NULL, ?)`,
        [newId(), user.user.id, instance.id, nowIso()],
      );

      const legacyDate = '2026-06-15';
      run(
        db,
        `INSERT INTO measurements (id, user_id, metric_id, value, value_text, measured_at, note, source, created_at)
         VALUES (?, ?, 'S05', 4, NULL, ?, 'legacy date-only', 'manual', ?)`,
        ['legacy-date-only', user.user.id, `${legacyDate}T12:00:00.000Z`, nowIso()],
      );
      run(
        db,
        `INSERT INTO measurements (id, user_id, metric_id, value, value_text, measured_at, note, source, created_at)
         VALUES (?, ?, 'S05', 4, NULL, ?, 'legacy timed', 'manual', ?)`,
        ['legacy-timed', user.user.id, `${legacyDate}T19:30:00.000Z`, nowIso()],
      );
      run(
        db,
        `INSERT INTO recommendations (id, user_id, type, title, body, explanation, action_json, status, source, dedupe_key, created_at)
         VALUES (?, ?, 'reduce_load', 'Legacy recommendation', 'Legacy body', '{}', '{}', 'accepted', 'preflight', ?, ?)`,
        ['legacy-rec', user.user.id, 'preflight-rec', nowIso()],
      );
      const before = snapshot(db);
      db.close();

      db = openDatabase(databasePath);
      try {
        const applied = runMigrations(db, migrationsDir);
        expect(applied).toEqual(['002_session_version.sql', '003_measured_on.sql']);
        expect(get<{ session_version: number }>(db, 'SELECT session_version FROM users WHERE id = ?', [user.user.id])?.session_version)
          .toBe(0);
        const measurementColumns = all<{ name: string }>(db, 'PRAGMA table_info(measurements)').map((column) => column.name);
        expect(measurementColumns).toContain('measured_on');
        expect(snapshot(db)).toEqual(before);

        const legacy = get<{ measured_at: string; measured_on: string | null }>(
          db,
          'SELECT measured_at, measured_on FROM measurements WHERE id = ?',
          ['legacy-date-only'],
        )!;
        expect(legacy.measured_at).toBe(`${legacyDate}T12:00:00.000Z`);
        expect(legacy.measured_on).toBeNull();

        // A date-only row written before migration is matched by its stored
        // timestamp; the same date-only input is a duplicate after upgrade.
        let legacyDuplicate: { code?: string } | null = null;
        try {
          insertMeasurement(db, {
            userId: user.user.id,
            metricId: 'S05',
            value: 4,
            measuredAt: legacyDate,
            now,
            source: 'preflight',
          });
        } catch (error) {
          legacyDuplicate = error as { code?: string };
        }
        expect(legacyDuplicate?.code).toBe('DUPLICATE_MEASUREMENT');

        // Explicitly timed input remains a separate measurement on the same day.
        expect(insertMeasurement(db, {
          userId: user.user.id,
          metricId: 'S05',
          value: 4,
          measuredAt: `${legacyDate}T20:00:00.000Z`,
          now,
          source: 'preflight',
        })).toBeTruthy();

        // New date-only rows carry the stable calendar date.
        const newDateOnlyId = insertMeasurement(db, {
          userId: user.user.id,
          metricId: 'P-SLEEP-HOURS',
          value: 7,
          measuredAt: legacyDate,
          now,
          source: 'preflight',
        });
        expect(get<{ measured_on: string | null }>(
          db,
          'SELECT measured_on FROM measurements WHERE id = ?',
          [newDateOnlyId],
        )?.measured_on).toBe(legacyDate);

        // Re-submitting the same date-only input on the next calendar day is
        // still rejected because measured_on is stable.
        let nextDayDuplicate: { code?: string } | null = null;
        try {
          insertMeasurement(db, {
            userId: user.user.id,
            metricId: 'P-SLEEP-HOURS',
            value: 7,
            measuredAt: legacyDate,
            now: new Date(now.getTime() + 24 * 60 * 60 * 1000),
            source: 'preflight',
          });
        } catch (error) {
          nextDayDuplicate = error as { code?: string };
        }
        expect(nextDayDuplicate?.code).toBe('DUPLICATE_MEASUREMENT');

        const afterBackup = snapshot(db);
        db.close();

        const backup = backupDatabase(databasePath, backupPath);
        expect(backup.integrity).toBe('ok');
        const copy = openDatabase(backupPath);
        try {
          expect(snapshot(copy)).toEqual(afterBackup);
          expect(get<{ measured_at: string; measured_on: string | null }>(
            copy,
            'SELECT measured_at, measured_on FROM measurements WHERE id = ?',
            ['legacy-date-only'],
          )).toEqual({ measured_at: `${legacyDate}T12:00:00.000Z`, measured_on: null });
        } finally {
          copy.close();
        }
      } finally {
        try { db.close(); } catch { /* already closed before backup */ }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps Docker build inputs in the build context while excluding secrets and local databases', () => {
    const root = process.cwd();
    const patterns = readFileSync(join(root, '.dockerignore'), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'));
    // vite build and the server tsc need these inputs inside `COPY . .`.
    expect(patterns).not.toContain('src/web');
    expect(patterns).not.toContain('vite.config.ts');
    expect(patterns.some((pattern) => pattern.startsWith('tsconfig'))).toBe(false);
    expect(patterns).toContain('node_modules');
    expect(patterns).toContain('dist');
    expect(patterns).toContain('.env');
    expect(patterns).toContain('.env.*');
    expect(patterns).toContain('!.env.example');
    expect(patterns).toContain('data/*.db');
    for (const required of [
      'package.json',
      'package-lock.json',
      'index.html',
      'vite.config.ts',
      'tsconfig.server.json',
      'tsconfig.web.json',
      'src/web/main.tsx',
      'src/server/index.ts',
      'Dockerfile',
      'docker-compose.yml',
      'migrations/001_init.sql',
      'migrations/002_session_version.sql',
      'migrations/003_measured_on.sql',
      'data/research-seed.json',
      'data/platform-content.json',
    ]) {
      expect(existsSync(join(root, required)), required).toBe(true);
    }
  });
});
