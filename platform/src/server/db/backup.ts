import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface BackupResult {
  source: string;
  output: string;
  integrity: string;
}

export function backupDatabase(sourcePath: string, outputPath: string): BackupResult {
  const source = resolve(sourcePath);
  const output = resolve(outputPath);
  mkdirSync(dirname(output), { recursive: true });
  const db = new DatabaseSync(source);
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    // VACUUM INTO creates a consistent copy without modifying the live database.
    db.prepare('VACUUM INTO ?').run(output);
  } finally {
    db.close();
  }
  const copy = new DatabaseSync(output, { readOnly: true });
  try {
    const row = copy.prepare('PRAGMA integrity_check').get() as Record<string, unknown> | undefined;
    const integrity = String(row ? Object.values(row)[0] : 'unknown');
    if (integrity !== 'ok') throw new Error(`Backup integrity check failed: ${integrity}`);
    return { source, output, integrity };
  } finally {
    copy.close();
  }
}
