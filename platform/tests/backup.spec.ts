import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { backupDatabase } from '../src/server/db/backup.js';
import { openDatabase } from '../src/server/db/client.js';
import { runMigrations } from '../src/server/db/migrate.js';
import { seedCatalog } from '../src/server/db/seed.js';

const dir = mkdtempSync(join(tmpdir(), 'human2-backup-test-'));

afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('SQLite backup and restore verification', () => {
  it('creates a consistent copy with passed integrity check and the same catalog counts', () => {
    const source = join(dir, 'source.db');
    const target = join(dir, 'backup.db');
    const db = openDatabase(source);
    runMigrations(db, resolve(process.cwd(), 'migrations'));
    seedCatalog(db, resolve(process.cwd(), 'data'));
    db.exec("INSERT INTO audit_logs (id, user_id, action, metadata_json, created_at) VALUES ('backup-test', NULL, 'test', '{}', '2026-12-31T00:00:00.000Z')");
    db.close();

    const result = backupDatabase(source, target);
    expect(result.integrity).toBe('ok');
    const copy = new DatabaseSync(target, { readOnly: true });
    try {
      const exercises = copy.prepare('SELECT COUNT(*) AS count FROM exercises').get() as { count: number };
      const directions = copy.prepare('SELECT COUNT(*) AS count FROM directions').get() as { count: number };
      expect(Number(exercises.count)).toBe(58);
      expect(Number(directions.count)).toBe(7);
      const integrity = copy.prepare('PRAGMA integrity_check').get() as Record<string, unknown>;
      expect(String(Object.values(integrity)[0])).toBe('ok');
    } finally {
      copy.close();
    }
  });
});
