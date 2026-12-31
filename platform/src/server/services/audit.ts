import { run, type Db } from '../db/client.js';
import { newId, nowIso } from '../utils.js';

export function writeAudit(
  db: Db,
  userId: string | null,
  action: string,
  resourceType?: string,
  resourceId?: string | null,
  metadata: Record<string, unknown> = {},
): void {
  run(
    db,
    `INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [newId(), userId, action, resourceType ?? null, resourceId ?? null, JSON.stringify(metadata), nowIso()],
  );
}
