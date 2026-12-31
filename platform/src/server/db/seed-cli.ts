import 'dotenv/config';
import { resolve } from 'node:path';
import { openDatabase } from './client.js';
import { runMigrations } from './migrate.js';
import { catalogCounts, seedCatalog } from './seed.js';

const dbPath = resolve(process.env.DATABASE_PATH ?? './data/human2.db');
const migrationsDir = resolve(process.env.MIGRATIONS_DIR ?? './migrations');
const db = openDatabase(dbPath);
runMigrations(db, migrationsDir);
const summary = seedCatalog(db, resolve(process.env.SEED_DIR ?? 'data'));
console.log(
  JSON.stringify(
    {
      database: dbPath,
      seeded: summary,
      catalogCounts: catalogCounts(db),
    },
    null,
    2,
  ),
);
db.close();
