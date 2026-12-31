import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { all, get, openDatabase, run, transaction, type Db } from './client.js';

interface MigrationRow {
  version: string;
}

export function runMigrations(db: Db, migrationsDir: string): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
  const applied = new Set(all<MigrationRow>(db, 'SELECT version FROM schema_migrations').map((r) => r.version));
  const newlyApplied: string[] = [];
  const files = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    transaction(db, () => {
      db.exec(sql);
      run(db, 'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)', [file, new Date().toISOString()]);
    });
    newlyApplied.push(file);
  }
  return newlyApplied;
}

export function hasTable(db: Db, name: string): boolean {
  return Boolean(get(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", [name]));
}

export function createMigratedDatabase(filename: string, migrationsDir: string): Db {
  const db = openDatabase(filename);
  runMigrations(db, migrationsDir);
  return db;
}
