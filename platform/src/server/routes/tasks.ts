import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all, get, run, transaction } from '../db/client.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import { maybeCreateAdaptationSuggestion } from '../services/adaptation.js';
import { getDirection, getMetric } from '../services/catalog.js';
import { ensureTaskInstances } from '../services/program.js';
import { getProfileByUserId } from '../services/users.js';
import { addDays, daysBetween, isValidDateString, localDate, newId, nowIso, parseJson } from '../utils.js';
import { insertMeasurement } from './measurements.js';
import { limitationExclusionReason, readStoredConstraints } from '../../shared/constraints.js';

interface InstanceJoinedRow {
  id: string;
  task_id: string;
  user_id: string;
  due_date: string;
  instance_status: string;
  progress: number;
  dedupe_key: string;
  instance_created_at: string;
  instance_updated_at: string;
  completed_at: string | null;
  title: string;
  instructions: string;
  kind: string;
  duration_min: number;
  program_version_id: string | null;
  week_index: number;
  weekday: number | null;
  item_key: string | null;
  checklist_json: string;
  metadata_json: string;
  direction_id: string;
  exercise_id: string | null;
  direction_slug: string;
  direction_name: string;
  direction_color: string;
  direction_icon: string;
  exercise_name: string | null;
  exercise_protocol: string | null;
  exercise_safety: string | null;
  evidence_provisional: string | null;
  dose_evidence: string | null;
  grade_status: string | null;
  evidence_limitation: string | null;
  exercise_origin: string | null;
  exercise_target: string | null;
  exercise_metric: string | null;
}

interface ResultRow {
  id: string;
  status: string;
  note: string | null;
  completed_minutes: number | null;
  perceived_effort: number | null;
  difficulty: number | null;
  checklist_json: string;
  value: number | null;
  value_text: string | null;
  created_at: string;
}

const INSTANCE_SELECT = `SELECT ti.id, ti.task_id, ti.user_id, ti.due_date, ti.status AS instance_status, ti.progress,
  ti.dedupe_key, ti.created_at AS instance_created_at, ti.updated_at AS instance_updated_at, ti.completed_at,
  t.title, t.instructions, t.kind, t.duration_min, t.program_version_id, t.week_index, t.weekday, t.item_key,
  t.checklist_json, t.metadata_json, t.direction_id, t.exercise_id,
  d.slug AS direction_slug, d.name_ru AS direction_name, d.color AS direction_color, d.icon AS direction_icon,
  e.name AS exercise_name, e.protocol AS exercise_protocol, e.safety AS exercise_safety,
  e.evidence_provisional, e.dose_evidence, e.grade_status, e.origin AS exercise_origin,
  e.evidence_limitation, e.target AS exercise_target, e.metric AS exercise_metric
  FROM task_instances ti
  JOIN tasks t ON t.id = ti.task_id
  JOIN directions d ON d.id = t.direction_id
  LEFT JOIN exercises e ON e.id = t.exercise_id`;

function mapResult(row: ResultRow) {
  return {
    id: row.id,
    status: row.status,
    note: row.note,
    completedMinutes: row.completed_minutes,
    perceivedEffort: row.perceived_effort,
    difficulty: row.difficulty,
    checklist: parseJson<Array<{ text: string; done: boolean }>>(row.checklist_json, []),
    value: row.value,
    valueText: row.value_text,
    createdAt: row.created_at,
  };
}

function mapInstance(row: InstanceJoinedRow, results: ResultRow[] = []) {
  return {
    id: row.id,
    taskId: row.task_id,
    dueDate: row.due_date,
    status: row.instance_status,
    progress: row.progress,
    createdAt: row.instance_created_at,
    updatedAt: row.instance_updated_at,
    completedAt: row.completed_at,
    title: row.title,
    instructions: row.instructions,
    kind: row.kind,
    durationMin: row.duration_min,
    programVersionId: row.program_version_id,
    weekIndex: row.week_index,
    weekday: row.weekday,
    checklist: parseJson<string[]>(row.checklist_json, []),
    metadata: parseJson<Record<string, unknown>>(row.metadata_json, {}),
    direction: {
      id: row.direction_id,
      slug: row.direction_slug,
      name: row.direction_name,
      color: row.direction_color,
      icon: row.direction_icon,
    },
    exercise: row.exercise_id
      ? {
          id: row.exercise_id,
          name: row.exercise_name,
          protocol: row.exercise_protocol,
          safety: row.exercise_safety,
          evidenceProvisional: row.evidence_provisional,
          doseEvidence: row.dose_evidence,
          gradeStatus: row.grade_status,
          evidenceLimitation: row.evidence_limitation,
          origin: row.exercise_origin,
          target: row.exercise_target,
          metric: row.exercise_metric,
          isPlatformPractice: Boolean(row.exercise_origin?.startsWith('platform:')),
        }
      : null,
    results: results.map(mapResult),
  };
}

export function getTaskInstance(db: Parameters<typeof get>[0], userId: string, id: string) {
  const row = get<InstanceJoinedRow>(db, `${INSTANCE_SELECT} WHERE ti.id = ? AND ti.user_id = ?`, [id, userId]);
  if (!row) return undefined;
  const results = all<ResultRow>(
    db,
    'SELECT * FROM task_results WHERE task_instance_id = ? AND user_id = ? ORDER BY created_at DESC',
    [id, userId],
  );
  return mapInstance(row, results);
}

function getRawInstance(db: Parameters<typeof get>[0], userId: string, id: string): InstanceJoinedRow | undefined {
  return get<InstanceJoinedRow>(db, `${INSTANCE_SELECT} WHERE ti.id = ? AND ti.user_id = ?`, [id, userId]);
}

export function registerTaskRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/tasks', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const query = z
      .object({
        from: z.string().optional(),
        to: z.string().optional(),
        status: z.string().optional(),
      })
      .safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр заданий', 'VALIDATION_ERROR');
    const from = query.data.from ?? today;
    const to = query.data.to ?? addDays(today, 13);
    if (!isValidDateString(from) || !isValidDateString(to)) throw badRequest('Некорректные даты диапазона', 'INVALID_DATE');
    if (to < from) throw badRequest('Дата окончания раньше начала', 'INVALID_RANGE');
    if (daysBetween(from, to) > 366) throw badRequest('Слишком большой диапазон', 'RANGE_TOO_LARGE');
    ensureTaskInstances(ctx.db, auth.id, { throughDays: 14 });
    const where = ['ti.user_id = ?', 'ti.due_date >= ?', 'ti.due_date <= ?'];
    const params: Array<string | number> = [auth.id, from, to];
    if (query.data.status) {
      where.push('ti.status = ?');
      params.push(query.data.status);
    }
    const rows = all<InstanceJoinedRow>(
      ctx.db,
      `${INSTANCE_SELECT} WHERE ${where.join(' AND ')} ORDER BY ti.due_date, ti.created_at`,
      params,
    );
    const tasks = rows.map((row) => mapInstance(row));
    const summary = {
      total: tasks.length,
      scheduled: tasks.filter((task) => task.status === 'scheduled').length,
      completed: tasks.filter((task) => task.status === 'completed').length,
      partial: tasks.filter((task) => task.status === 'partial').length,
      skipped: tasks.filter((task) => task.status === 'skipped').length,
      cancelled: tasks.filter((task) => task.status === 'cancelled').length,
      plannedMinutes: tasks.filter((task) => !['cancelled', 'skipped'].includes(task.status)).reduce((sum, task) => sum + task.durationMin, 0),
    };
    return { today, timezone: profile.timezone, from, to, tasks, summary };
  });

  app.get('/api/tasks/instances/:id', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const instance = getTaskInstance(ctx.db, auth.id, params.id);
    if (!instance) throw notFound('Задание не найдено');
    return { task: instance };
  });

  app.post('/api/tasks/instances/:id/complete', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const parsed = z
      .object({
        status: z.enum(['completed', 'partial']),
        progress: z.number().int().min(1).max(99).optional(),
        note: z.string().max(4000).optional(),
        completedMinutes: z.number().int().min(0).max(600).optional(),
        perceivedEffort: z.number().int().min(0).max(10).optional(),
        difficulty: z.number().int().min(0).max(10).optional(),
        checklist: z.array(z.object({ text: z.string().min(1).max(300), done: z.boolean() })).max(50).optional(),
        metricId: z.string().min(1).max(40).optional(),
        value: z.number().finite().optional(),
        valueText: z.string().max(4000).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте результат задания', 'VALIDATION_ERROR', parsed.error.issues);
    const existing = getRawInstance(ctx.db, auth.id, params.id);
    if (!existing) throw notFound('Задание не найдено');
    if (!['scheduled', 'partial'].includes(existing.instance_status)) throw conflict('Это задание уже закрыто или отменено', 'TASK_NOT_OPEN');
    if (parsed.data.metricId) {
      if (!getMetric(ctx.db, parsed.data.metricId)) throw badRequest('Неизвестная метрика', 'UNKNOWN_METRIC');
      if (parsed.data.value === undefined && !parsed.data.valueText) {
        throw badRequest('Для метрики укажите числовое значение или текстовое описание', 'MEASUREMENT_VALUE_REQUIRED');
      }
    }
    let status = parsed.data.status;
    const checklist = parsed.data.checklist ?? [];
    if (status === 'completed' && checklist.length > 0 && checklist.some((item) => !item.done)) status = 'partial';
    let progress = status === 'completed' ? 100 : (parsed.data.progress ?? 50);
    if (status === 'partial' && parsed.data.progress === undefined && checklist.length > 0) {
      const done = checklist.filter((item) => item.done).length;
      progress = Math.max(1, Math.min(99, Math.round((done / checklist.length) * 100)));
    }
    const now = nowIso();
    let measurementId: string | null = null;
    transaction(ctx.db, () => {
      run(
        ctx.db,
        `UPDATE task_instances SET status = ?, progress = ?, completed_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [status, progress, status === 'completed' ? now : null, now, params.id, auth.id],
      );
      const resultId = newId();
      run(
        ctx.db,
        `INSERT INTO task_results (
           id, user_id, task_instance_id, status, note, completed_minutes, perceived_effort, difficulty,
           checklist_json, value, value_text, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          resultId,
          auth.id,
          params.id,
          status,
          parsed.data.note?.trim() || null,
          parsed.data.completedMinutes ?? null,
          parsed.data.perceivedEffort ?? null,
          parsed.data.difficulty ?? null,
          JSON.stringify(checklist),
          parsed.data.value ?? null,
          parsed.data.valueText?.trim() || null,
          now,
        ],
      );
      if (parsed.data.metricId) {
        measurementId = insertMeasurement(ctx.db, {
          userId: auth.id,
          metricId: parsed.data.metricId,
          value: parsed.data.value,
          valueText: parsed.data.valueText,
          measuredAt: now,
          note: parsed.data.note,
          source: `task:${params.id}`,
        });
      }
    });
    writeAudit(ctx.db, auth.id, 'task.complete', 'task_instance', params.id, {
      status,
      progress,
      measurementId,
    });
    maybeCreateAdaptationSuggestion(ctx.db, auth.id);
    return { task: getTaskInstance(ctx.db, auth.id, params.id), measurementId };
  });

  app.post('/api/tasks/instances/:id/skip', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const parsed = z.object({ reason: z.string().max(1000).optional() }).safeParse(request.body ?? {});
    if (!parsed.success) throw badRequest('Некорректная причина пропуска', 'VALIDATION_ERROR');
    const existing = getRawInstance(ctx.db, auth.id, params.id);
    if (!existing) throw notFound('Задание не найдено');
    if (!['scheduled', 'partial'].includes(existing.instance_status)) throw conflict('Это задание уже закрыто или отменено', 'TASK_NOT_OPEN');
    const now = nowIso();
    transaction(ctx.db, () => {
      run(ctx.db, "UPDATE task_instances SET status = 'skipped', progress = 0, updated_at = ? WHERE id = ? AND user_id = ?", [
        now,
        params.id,
        auth.id,
      ]);
      run(
        ctx.db,
        `INSERT INTO task_results (id, user_id, task_instance_id, status, note, checklist_json, created_at)
         VALUES (?, ?, ?, 'skipped', ?, '[]', ?)`,
        [newId(), auth.id, params.id, parsed.data.reason?.trim() || null, now],
      );
    });
    writeAudit(ctx.db, auth.id, 'task.skip', 'task_instance', params.id);
    return { task: getTaskInstance(ctx.db, auth.id, params.id) };
  });

  app.post('/api/tasks/instances/:id/cancel', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const existing = getRawInstance(ctx.db, auth.id, params.id);
    if (!existing) throw notFound('Задание не найдено');
    if (existing.instance_status !== 'scheduled') throw conflict('Отменить можно только запланированное задание', 'TASK_NOT_CANCELLABLE');
    run(ctx.db, "UPDATE task_instances SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ?", [
      nowIso(),
      params.id,
      auth.id,
    ]);
    writeAudit(ctx.db, auth.id, 'task.cancel', 'task_instance', params.id);
    return { task: getTaskInstance(ctx.db, auth.id, params.id) };
  });

  app.post('/api/tasks/instances/:id/reschedule', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const parsed = z.object({ dueDate: z.string() }).safeParse(request.body);
    if (!parsed.success || !isValidDateString(parsed.data.dueDate)) throw badRequest('Укажите корректную дату', 'INVALID_DATE');
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    if (parsed.data.dueDate < today) throw badRequest('Нельзя перенести задание в прошлое', 'DATE_IN_PAST');
    const existing = getRawInstance(ctx.db, auth.id, params.id);
    if (!existing) throw notFound('Задание не найдено');
    if (existing.instance_status !== 'scheduled') throw conflict('Перенести можно только запланированное задание', 'TASK_NOT_OPEN');
    run(ctx.db, 'UPDATE task_instances SET due_date = ?, updated_at = ? WHERE id = ? AND user_id = ?', [
      parsed.data.dueDate,
      nowIso(),
      params.id,
      auth.id,
    ]);
    writeAudit(ctx.db, auth.id, 'task.reschedule', 'task_instance', params.id, { from: existing.due_date, to: parsed.data.dueDate });
    return { task: getTaskInstance(ctx.db, auth.id, params.id) };
  });

  app.post('/api/tasks/instances/:id/repeat', async (request, reply) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const parsed = z.object({ dueDate: z.string().optional() }).safeParse(request.body ?? {});
    if (!parsed.success) throw badRequest('Некорректная дата повтора', 'VALIDATION_ERROR');
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const dueDate = parsed.data.dueDate ?? addDays(today, 1);
    if (!isValidDateString(dueDate) || dueDate < today) throw badRequest('Укажите будущую или сегодняшнюю дату', 'INVALID_DATE');
    const existing = getRawInstance(ctx.db, auth.id, params.id);
    if (!existing) throw notFound('Задание не найдено');
    if (existing.instance_status === 'cancelled') throw conflict('Отменённое задание нельзя повторить', 'TASK_CANCELLED');
    if (existing.exercise_id) {
      // Repeating a previously completed catalog exercise is a new assignment:
      // current limitations and exclusions must apply, while the historical
      // result of the original task stays untouched.
      const constraints = readStoredConstraints(parseJson<Record<string, unknown>>(profile.constraints_json, {}));
      const reason = limitationExclusionReason(
        { id: existing.exercise_id },
        constraints.limitations,
        constraints.excludedExerciseIds,
      );
      if (reason) {
        throw conflict(`Повтор задания заблокирован действующими ограничениями: ${reason}`, 'LIMITATION_BLOCKS_TASK');
      }
    }
    const id = newId();
    const now = nowIso();
    run(
      ctx.db,
      `INSERT INTO task_instances (id, task_id, user_id, due_date, status, progress, dedupe_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'scheduled', 0, ?, ?, ?)`,
      [id, existing.task_id, auth.id, dueDate, `repeat:${id}`, now, now],
    );
    writeAudit(ctx.db, auth.id, 'task.repeat', 'task_instance', id, { sourceInstanceId: params.id, dueDate });
    return reply.code(201).send({ task: getTaskInstance(ctx.db, auth.id, id) });
  });

  app.post('/api/tasks/custom', async (request, reply) => {
    const auth = request.authUser!;
    const parsed = z
      .object({
        title: z.string().trim().min(2).max(160),
        instructions: z.string().trim().min(2).max(4000),
        directionId: z.string().min(1).max(40),
        kind: z.enum(['daily', 'periodic', 'one_off', 'extra', 'complex', 'project']),
        durationMin: z.number().int().min(1).max(240),
        dueDate: z.string().optional(),
        checklist: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте поля задания', 'VALIDATION_ERROR', parsed.error.issues);
    if (!getDirection(ctx.db, parsed.data.directionId)) throw badRequest('Неизвестное направление', 'UNKNOWN_DIRECTION');
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const dueDate = parsed.data.dueDate ?? today;
    if (!isValidDateString(dueDate) || dueDate < today) throw badRequest('Укажите будущую или сегодняшнюю дату', 'INVALID_DATE');
    const taskId = newId();
    const instanceId = newId();
    const now = nowIso();
    transaction(ctx.db, () => {
      run(
        ctx.db,
        `INSERT INTO tasks (
           id, user_id, program_version_id, direction_id, exercise_id, title, instructions, kind,
           duration_min, weekday, week_index, item_key, checklist_json, metadata_json, active, created_at
         ) VALUES (?, ?, NULL, ?, NULL, ?, ?, ?, ?, NULL, 0, ?, ?, '{"custom":true}', 1, ?)`,
        [
          taskId,
          auth.id,
          parsed.data.directionId,
          parsed.data.title,
          parsed.data.instructions,
          parsed.data.kind,
          parsed.data.durationMin,
          `custom:${taskId}`,
          JSON.stringify(parsed.data.checklist),
          now,
        ],
      );
      run(
        ctx.db,
        `INSERT INTO task_instances (id, task_id, user_id, due_date, status, progress, dedupe_key, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'scheduled', 0, ?, ?, ?)`,
        [instanceId, taskId, auth.id, dueDate, `custom:${instanceId}`, now, now],
      );
    });
    writeAudit(ctx.db, auth.id, 'task.create_custom', 'task', taskId, { kind: parsed.data.kind, dueDate });
    return reply.code(201).send({ task: getTaskInstance(ctx.db, auth.id, instanceId) });
  });
}
