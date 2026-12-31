import 'dotenv/config';
import { resolve } from 'node:path';
import { hasTable, runMigrations } from './migrate.js';
import { openDatabase } from './client.js';

const dbPath = resolve(process.env.DATABASE_PATH ?? './data/human2.db');
const migrationsDir = resolve(process.env.MIGRATIONS_DIR ?? './migrations');
const db = openDatabase(dbPath);
const applied = runMigrations(db, migrationsDir);
if (!hasTable(db, 'directions')) {
  throw new Error('Migration completed without catalog tables');
}
console.log(JSON.stringify({ database: dbPath, applied, tablesReady: true }, null, 2));
db.close();
