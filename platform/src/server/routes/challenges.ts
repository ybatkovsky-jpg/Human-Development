import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all, get, run } from '../db/client.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import { getChallenge } from '../services/catalog.js';
import { getProfileByUserId } from '../services/users.js';
import { addDays, localDate, newId, nowIso, parseJson } from '../utils.js';

interface AttemptJoinedRow {
  id: string;
  challenge_id: string;
  user_id: string;
  status: string;
  started_at: string;
  due_date: string;
  completed_at: string | null;
  reflection: string | null;
  criteria_json: string;
  self_check_json: string;
  passed: number | null;
  created_at: string;
  updated_at: string;
  challenge_title: string;
  challenge_description: string;
  challenge_goal: string;
  challenge_level: string;
  challenge_conditions: string;
  challenge_restrictions: string;
  challenge_verification: string;
  challenge_safety: string;
  direction_id: string;
  direction_name: string;
  direction_color: string;
  direction_slug: string;
}

const ATTEMPT_SELECT = `SELECT a.*, c.title AS challenge_title, c.description AS challenge_description,
  c.goal AS challenge_goal, c.level AS challenge_level, c.conditions AS challenge_conditions,
  c.restrictions AS challenge_restrictions, c.verification AS challenge_verification,
  c.safety AS challenge_safety, c.direction_id, d.name_ru AS direction_name,
  d.color AS direction_color, d.slug AS direction_slug
  FROM challenge_attempts a
  JOIN challenges c ON c.id = a.challenge_id
  JOIN directions d ON d.id = c.direction_id`;

function mapAttempt(row: AttemptJoinedRow) {
  return {
    id: row.id,
    challengeId: row.challenge_id,
    status: row.status,
    startedAt: row.started_at,
    dueDate: row.due_date,
    completedAt: row.completed_at,
    reflection: row.reflection,
    criteria: parseJson<string[]>(row.criteria_json, []),
    selfCheck: parseJson<boolean[]>(row.self_check_json, []),
    passed: row.passed === null ? null : Boolean(row.passed),
    challenge: {
      id: row.challenge_id,
      title: row.challenge_title,
      description: row.challenge_description,
      goal: row.challenge_goal,
      level: row.challenge_level,
      conditions: row.challenge_conditions,
      restrictions: row.challenge_restrictions,
      verification: row.challenge_verification,
      safety: row.challenge_safety,
    },
    direction: {
      id: row.direction_id,
      name: row.direction_name,
      color: row.direction_color,
      slug: row.direction_slug,
    },
  };
}

function getAttemptRow(db: Parameters<typeof get>[0], userId: string, id: string): AttemptJoinedRow | undefined {
  return get<AttemptJoinedRow>(db, `${ATTEMPT_SELECT} WHERE a.id = ? AND a.user_id = ?`, [id, userId]);
}

export function registerChallengeRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/challenges/attempts', async (request) => {
    const auth = request.authUser!;
    const query = z.object({ status: z.string().optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр попыток', 'VALIDATION_ERROR');
    const where = ['a.user_id = ?'];
    const params: string[] = [auth.id];
    if (query.data.status) {
      where.push('a.status = ?');
      params.push(query.data.status);
    }
    return { attempts: all<AttemptJoinedRow>(ctx.db, `${ATTEMPT_SELECT} WHERE ${where.join(' AND ')} ORDER BY a.started_at DESC`, params).map(mapAttempt) };
  });

  app.get('/api/challenges/attempts/:id', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const row = getAttemptRow(ctx.db, auth.id, params.id);
    if (!row) throw notFound('Попытка испытания не найдена');
    return { attempt: mapAttempt(row) };
  });

  app.post('/api/challenges/:id/start', async (request, reply) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const challenge = getChallenge(ctx.db, params.id);
    if (!challenge) throw notFound('Испытание не найдено');
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const existingActive = get<{ id: string }>(
      ctx.db,
      "SELECT id FROM challenge_attempts WHERE user_id = ? AND challenge_id = ? AND status = 'active' LIMIT 1",
      [auth.id, params.id],
    );
    if (existingActive) throw conflict('У вас уже есть активная попытка этого испытания', 'CHALLENGE_ALREADY_ACTIVE');
    const id = newId();
    const now = nowIso();
    const dueDate = addDays(today, Math.max(0, challenge.durationDays - 1));
    run(
      ctx.db,
      `INSERT INTO challenge_attempts (id, challenge_id, user_id, status, started_at, due_date, criteria_json, self_check_json, created_at, updated_at)
       VALUES (?, ?, ?, 'active', ?, ?, ?, '[]', ?, ?)`,
      [id, params.id, auth.id, now, dueDate, JSON.stringify(challenge.criteria), now, now],
    );
    writeAudit(ctx.db, auth.id, 'challenge.start', 'challenge_attempt', id, { challengeId: params.id, dueDate });
    return reply.code(201).send({ attempt: mapAttempt(getAttemptRow(ctx.db, auth.id, id)!) });
  });

  app.post('/api/challenges/attempts/:id/complete', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const parsed = z
      .object({
        selfCheck: z.array(z.boolean()).max(30),
        reflection: z.string().trim().min(3).max(4000),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте критерии и рефлексию', 'VALIDATION_ERROR', parsed.error.issues);
    const row = getAttemptRow(ctx.db, auth.id, params.id);
    if (!row) throw notFound('Попытка испытания не найдена');
    if (row.status !== 'active') throw conflict('Испытание уже завершено или остановлено', 'CHALLENGE_NOT_ACTIVE');
    const criteria = parseJson<string[]>(row.criteria_json, []);
    if (parsed.data.selfCheck.length !== criteria.length) {
      throw badRequest('Отметьте каждый критерий испытания', 'CHECKLIST_LENGTH_MISMATCH');
    }
    const passed = parsed.data.selfCheck.every(Boolean);
    const now = nowIso();
    run(
      ctx.db,
      `UPDATE challenge_attempts SET status = ?, completed_at = ?, reflection = ?, self_check_json = ?, passed = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [passed ? 'completed' : 'partial', now, parsed.data.reflection, JSON.stringify(parsed.data.selfCheck), passed ? 1 : 0, now, params.id, auth.id],
    );
    writeAudit(ctx.db, auth.id, 'challenge.complete', 'challenge_attempt', params.id, { passed, status: passed ? 'completed' : 'partial' });
    return { attempt: mapAttempt(getAttemptRow(ctx.db, auth.id, params.id)!) };
  });

  app.post('/api/challenges/attempts/:id/abandon', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const row = getAttemptRow(ctx.db, auth.id, params.id);
    if (!row) throw notFound('Попытка испытания не найдена');
    if (row.status !== 'active') throw conflict('Попытка уже закрыта', 'CHALLENGE_NOT_ACTIVE');
    const now = nowIso();
    run(
      ctx.db,
      "UPDATE challenge_attempts SET status = 'abandoned', completed_at = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      [now, now, params.id, auth.id],
    );
    writeAudit(ctx.db, auth.id, 'challenge.abandon', 'challenge_attempt', params.id);
    return { attempt: mapAttempt(getAttemptRow(ctx.db, auth.id, params.id)!) };
  });
}
