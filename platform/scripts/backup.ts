import 'dotenv/config';
import { resolve } from 'node:path';
import { backupDatabase } from '../src/server/db/backup.js';

const source = resolve(process.env.DATABASE_PATH ?? './data/human2.db');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const output = resolve(process.argv[2] ?? process.env.BACKUP_DIR ?? './backups', `human2-${stamp}.db`);
const result = backupDatabase(source, output);
console.log(JSON.stringify({ ...result, note: 'SQLite VACUUM INTO; проверьте копию на отдельном стенде перед восстановлением.' }, null, 2));
