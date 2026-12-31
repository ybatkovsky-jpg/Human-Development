import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type DbValue = string | number | null | Uint8Array;

export type Db = DatabaseSync;

export function openDatabase(filename: string): Db {
  if (filename !== ':memory:') {
    mkdirSync(dirname(filename), { recursive: true });
  }
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  if (filename !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  return db;
}

export function all<T>(db: Db, sql: string, params: DbValue[] = []): T[] {
  const statement = db.prepare(sql);
  return statement.all(...params) as unknown as T[];
}

export function get<T>(db: Db, sql: string, params: DbValue[] = []): T | undefined {
  const statement = db.prepare(sql);
  return statement.get(...params) as unknown as T | undefined;
}

export function run(db: Db, sql: string, params: DbValue[] = []): number {
  const statement = db.prepare(sql);
  return Number(statement.run(...params).changes);
}

export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}
