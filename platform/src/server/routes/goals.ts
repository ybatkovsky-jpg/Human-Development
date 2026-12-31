import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all, get, run, type Db } from '../db/client.js';
import { badRequest, notFound } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import { getDirection } from '../services/catalog.js';
import { isValidDateString, newId, nowIso } from '../utils.js';

interface GoalRow {
  id: string;
  user_id: string;
  direction_id: string | null;
  title: string;
  description: string | null;
  target_value: number | null;
  unit: string | null;
  target_date: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

function mapGoal(row: GoalRow) {
  return {
    id: row.id,
    directionId: row.direction_id,
    title: row.title,
    description: row.description,
    targetValue: row.target_value,
    unit: row.unit,
    targetDate: row.target_date,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}

export function registerGoalRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/goals', async (request) => {
    const auth = request.authUser!;
    const query = z.object({ status: z.string().optional(), directionId: z.string().optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр целей', 'VALIDATION_ERROR');
    const where = ['user_id = ?'];
    const params: string[] = [auth.id];
    if (query.data.status) {
      where.push('status = ?');
      params.push(query.data.status);
    }
    if (query.data.directionId) {
      where.push('direction_id = ?');
      params.push(query.data.directionId);
    }
    return { goals: all<GoalRow>(ctx.db, `SELECT * FROM goals WHERE ${where.join(' AND ')} ORDER BY created_at DESC`, params).map(mapGoal) };
  });

  app.post('/api/goals', async (request, reply) => {
    const auth = request.authUser!;
    const parsed = z
      .object({
        directionId: z.string().min(1).max(40),
        title: z.string().trim().min(2).max(200),
        description: z.string().max(2000).optional(),
        targetValue: z.number().finite().optional(),
        unit: z.string().trim().max(40).optional(),
        targetDate: z.string().optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте поля цели', 'VALIDATION_ERROR', parsed.error.issues);
    if (!getDirection(ctx.db, parsed.data.directionId)) throw badRequest('Неизвестное направление', 'UNKNOWN_DIRECTION');
    if (parsed.data.targetDate && !isValidDateString(parsed.data.targetDate)) throw badRequest('Некорректная дата цели', 'INVALID_DATE');
    const id = newId();
    const now = nowIso();
    run(
      ctx.db,
      `INSERT INTO goals (id, user_id, direction_id, title, description, target_value, unit, target_date, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [
        id,
        auth.id,
        parsed.data.directionId,
        parsed.data.title,
        parsed.data.description ?? null,
        parsed.data.targetValue ?? null,
        parsed.data.unit ?? null,
        parsed.data.targetDate ?? null,
        now,
        now,
      ],
    );
    writeAudit(ctx.db, auth.id, 'goal.create', 'goal', id, { directionId: parsed.data.directionId });
    const row = get<GoalRow>(ctx.db, 'SELECT * FROM goals WHERE id = ? AND user_id = ?', [id, auth.id])!;
    return reply.code(201).send({ goal: mapGoal(row) });
  });

  app.patch('/api/goals/:id', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(200).optional(),
        description: z.string().max(2000).nullable().optional(),
        targetValue: z.number().finite().nullable().optional(),
        unit: z.string().trim().max(40).nullable().optional(),
        targetDate: z.string().nullable().optional(),
        status: z.enum(['active', 'completed', 'paused', 'archived']).optional(),
        directionId: z.string().optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте поля цели', 'VALIDATION_ERROR', parsed.error.issues);
    if (parsed.data.targetDate && !isValidDateString(parsed.data.targetDate)) throw badRequest('Некорректная дата цели', 'INVALID_DATE');
    if (parsed.data.directionId && !getDirection(ctx.db, parsed.data.directionId)) throw badRequest('Неизвестное направление', 'UNKNOWN_DIRECTION');
    const existing = get<GoalRow>(ctx.db, 'SELECT * FROM goals WHERE id = ? AND user_id = ?', [params.id, auth.id]);
    if (!existing) throw notFound('Цель не найдена');
    const now = nowIso();
    const fields: string[] = [];
    const values: Array<string | number | null> = [];
    const set = (field: string, value: string | number | null) => {
      fields.push(`${field} = ?`);
      values.push(value);
    };
    if (parsed.data.title !== undefined) set('title', parsed.data.title);
    if (parsed.data.description !== undefined) set('description', parsed.data.description);
    if (parsed.data.targetValue !== undefined) set('target_value', parsed.data.targetValue);
    if (parsed.data.unit !== undefined) set('unit', parsed.data.unit);
    if (parsed.data.targetDate !== undefined) set('target_date', parsed.data.targetDate);
    if (parsed.data.directionId !== undefined) set('direction_id', parsed.data.directionId);
    if (parsed.data.status !== undefined) {
      set('status', parsed.data.status);
      set('completed_at', parsed.data.status === 'completed' ? now : null);
    }
    if (fields.length === 0) return { goal: mapGoal(existing) };
    set('updated_at', now);
    values.push(params.id, auth.id);
    run(ctx.db, `UPDATE goals SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, values);
    writeAudit(ctx.db, auth.id, 'goal.update', 'goal', params.id, { status: parsed.data.status ?? existing.status });
    return { goal: mapGoal(get<GoalRow>(ctx.db, 'SELECT * FROM goals WHERE id = ? AND user_id = ?', [params.id, auth.id])!) };
  });

  app.delete('/api/goals/:id', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const existing = get<GoalRow>(ctx.db, 'SELECT id FROM goals WHERE id = ? AND user_id = ?', [params.id, auth.id]);
    if (!existing) throw notFound('Цель не найдена');
    run(ctx.db, 'DELETE FROM goals WHERE id = ? AND user_id = ?', [params.id, auth.id]);
    writeAudit(ctx.db, auth.id, 'goal.delete', 'goal', params.id);
    return { deleted: true };
  });
}
