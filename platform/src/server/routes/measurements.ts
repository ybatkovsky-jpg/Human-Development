import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all, get, run, transaction, type Db } from '../db/client.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import { getMetric } from '../services/catalog.js';
import { expireStaleRecommendationsForNewData } from '../services/adaptation.js';
import { isValidDateString, localDate, newId, nowIso, zonedDateTimeToUtc } from '../utils.js';
import { isTextOnlyMetric, metricNumericRange } from '../../shared/measurement-rules.js';

interface MeasurementRow {
  id: string;
  user_id: string;
  metric_id: string;
  value: number | null;
  value_text: string | null;
  measured_at: string;
  measured_on: string | null;
  note: string | null;
  source: string;
  created_at: string;
  metric_name: string;
  metric_unit: string;
  metric_frequency: string;
  metric_direction_id: string | null;
  metric_origin: string;
  metric_status: string;
  metric_evidence_grade: string | null;
  metric_is_validated: number;
}

const MEASUREMENT_SELECT = `SELECT m.*, mt.name AS metric_name, mt.unit AS metric_unit, mt.frequency AS metric_frequency,
  mt.direction_id AS metric_direction_id, mt.origin AS metric_origin, mt.status AS metric_status,
  mt.evidence_grade AS metric_evidence_grade, mt.is_validated AS metric_is_validated
  FROM measurements m JOIN metrics mt ON mt.id = m.metric_id`;

function mapMeasurement(row: MeasurementRow) {
  return {
    id: row.id,
    metricId: row.metric_id,
    value: row.value,
    valueText: row.value_text,
    measuredAt: row.measured_at,
    measuredOn: row.measured_on,
    note: row.note,
    source: row.source,
    createdAt: row.created_at,
    metricName: row.metric_name,
    metricUnit: row.metric_unit,
    metricFrequency: row.metric_frequency,
    directionId: row.metric_direction_id,
    metricOrigin: row.metric_origin,
    metricStatus: row.metric_status,
    metricEvidenceGrade: row.metric_evidence_grade,
    metricValidated: Boolean(row.metric_is_validated),
  };
}

export function normalizeMeasuredAt(input: string | undefined, timezone = 'UTC', now = new Date()): string {
  if (!input) return nowIso();
  if (isValidDateString(input)) {
    const today = localDate(now, timezone);
    if (input > today) {
      throw badRequest('Нельзя указать будущую дату измерения', 'FUTURE_MEASUREMENT');
    }
    if (input < today) {
      // Past dates are stored as local noon converted to UTC. A fixed 12:00
      // UTC would be the next calendar day in UTC+13/+14 and the previous one
      // in UTC−12; local noon is also away from DST transitions at midnight.
      return zonedDateTimeToUtc(input, { hour: 12 }, timezone).toISOString();
    }
    // Today's date-only input must never get a timestamp in the future (for
    // example local noon at 08:00), and it must be deterministic so that two
    // identical date-only submissions are still detected as duplicates. Use
    // the start of the current local day; if a DST transition makes that
    // instant not belong to the requested local date, fall back to `now`.
    const startOfDay = zonedDateTimeToUtc(input, { hour: 0 }, timezone);
    if (startOfDay.getTime() <= now.getTime() && localDate(startOfDay, timezone) === input) {
      return startOfDay.toISOString();
    }
    return now.toISOString();
  }
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) throw badRequest('Некорректная дата измерения', 'INVALID_DATE');
  if (parsed.getTime() > now.getTime() + 5 * 60 * 1000) {
    throw badRequest('Нельзя указать будущую дату измерения', 'FUTURE_MEASUREMENT');
  }
  return parsed.toISOString();
}

export interface InsertMeasurementInput {
  userId: string;
  metricId: string;
  value?: number | null;
  valueText?: string | null;
  measuredAt?: string;
  note?: string | null;
  source?: string;
  /** Explicit clock for normalization; defaults to the current time. */
  now?: Date;
}

export function insertMeasurement(db: Db, input: InsertMeasurementInput): string {
  const inTransaction = Boolean((db as Db & { isTransaction?: boolean }).isTransaction);
  return inTransaction
    ? insertMeasurementWithinTransaction(db, input)
    : transaction(db, () => insertMeasurementWithinTransaction(db, input));
}

function insertMeasurementWithinTransaction(
  db: Db,
  input: InsertMeasurementInput,
): string {
  const metric = getMetric(db, input.metricId);
  if (!metric) throw badRequest('Неизвестная метрика', 'UNKNOWN_METRIC');
  const hasValue = typeof input.value === 'number' && Number.isFinite(input.value);
  const hasText = typeof input.valueText === 'string' && input.valueText.trim().length > 0;
  if (!hasValue && !hasText) throw badRequest('Укажите числовое значение или текстовое описание', 'MEASUREMENT_VALUE_REQUIRED');
  if (isTextOnlyMetric(input.metricId)) {
    if (hasValue) {
      throw badRequest(
        'Для этой метрики числовая шкала не определена. Укажите текстовое описание.',
        'METRIC_TEXT_ONLY',
      );
    }
  } else {
    const range = metricNumericRange(input.metricId);
    if (!range) throw badRequest('Для метрики не заданы правила числовой шкалы', 'UNKNOWN_METRIC');
    if (!hasValue) {
      throw badRequest(
        `Для этой метрики укажите числовое значение в диапазоне ${range.min}–${range.max}.`,
        'MEASUREMENT_NUMERIC_REQUIRED',
      );
    }
    if (input.value! < range.min || input.value! > range.max) {
      throw badRequest(
        `Значение вне допустимого диапазона ${range.min}–${range.max}. Проверьте единицу измерения.`,
        'MEASUREMENT_OUT_OF_RANGE',
        { metricId: input.metricId, min: range.min, max: range.max },
      );
    }
  }
  const timezone =
    get<{ timezone: string }>(db, 'SELECT timezone FROM profiles WHERE user_id = ?', [input.userId])?.timezone ?? 'UTC';
  const nowDate = input.now ?? new Date();
  const dateOnly = typeof input.measuredAt === 'string' && isValidDateString(input.measuredAt);
  const measuredOn = dateOnly ? input.measuredAt! : null;
  const measuredAt = normalizeMeasuredAt(input.measuredAt, timezone, nowDate);
  const valueText = hasText ? input.valueText!.trim() : null;
  let sameMoment: Array<{ value: number | null; value_text: string | null }>;
  if (measuredOn) {
    // Duplicate detection for a date-only input uses the stable local calendar
    // date, not the timestamp chosen for today's storage rule. Re-submitting
    // the same date on another day must be recognized. Legacy rows without
    // measured_on are matched via their stored local start/noon timestamps.
    const localStart = zonedDateTimeToUtc(measuredOn, { hour: 0 }, timezone).toISOString();
    const localNoon = zonedDateTimeToUtc(measuredOn, { hour: 12 }, timezone).toISOString();
    const legacyNoon = `${measuredOn}T12:00:00.000Z`;
    sameMoment = all<{ value: number | null; value_text: string | null }>(
      db,
      `SELECT value, value_text FROM measurements
       WHERE user_id = ? AND metric_id = ? AND (
         measured_on = ? OR (measured_on IS NULL AND measured_at IN (?, ?, ?))
       )`,
      [input.userId, input.metricId, measuredOn, localStart, localNoon, legacyNoon],
    );
  } else {
    sameMoment = all<{ value: number | null; value_text: string | null }>(
      db,
      'SELECT value, value_text FROM measurements WHERE user_id = ? AND metric_id = ? AND measured_at = ?',
      [input.userId, input.metricId, measuredAt],
    );
  }
  const duplicate = sameMoment.some((row) => {
    const sameValue = hasValue ? row.value !== null && row.value === input.value! : row.value === null;
    const sameText = hasText ? row.value_text === valueText : row.value_text === null;
    return sameValue && sameText;
  });
  if (duplicate) {
    throw conflict('Такое измерение уже сохранено. Измените значение или время.', 'DUPLICATE_MEASUREMENT');
  }
  const createdAt = nowIso();
  const id = newId();
  run(
    db,
    `INSERT INTO measurements (id, user_id, metric_id, value, value_text, measured_at, note, source, created_at, measured_on)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.userId,
      input.metricId,
      hasValue ? input.value! : null,
      valueText,
      measuredAt,
      input.note?.trim() || null,
      input.source ?? 'manual',
      createdAt,
      measuredOn,
    ],
  );
  // Any new measurement requires a fresh recommendation calculation. An
  // adverse measurement invalidates all pending suggestions, a neutral one
  // only pending load increases.
  expireStaleRecommendationsForNewData(db, input.userId, {
    metricId: input.metricId,
    numericValue: hasValue ? input.value! : null,
  });
  return id;
}

export function registerMeasurementRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/measurements', async (request) => {
    const auth = request.authUser!;
    const query = z
      .object({
        metricId: z.string().optional(),
        directionId: z.string().optional(),
        from: z.string().optional(),
        to: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(2000).optional(),
      })
      .safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр измерений', 'VALIDATION_ERROR');
    const where = ['m.user_id = ?'];
    const params: Array<string | number> = [auth.id];
    if (query.data.metricId) {
      where.push('m.metric_id = ?');
      params.push(query.data.metricId);
    }
    if (query.data.directionId) {
      where.push('mt.direction_id = ?');
      params.push(query.data.directionId);
    }
    if (query.data.from) {
      if (!isValidDateString(query.data.from)) throw badRequest('Некорректная дата from', 'INVALID_DATE');
      where.push('m.measured_at >= ?');
      params.push(`${query.data.from}T00:00:00.000Z`);
    }
    if (query.data.to) {
      if (!isValidDateString(query.data.to)) throw badRequest('Некорректная дата to', 'INVALID_DATE');
      where.push('m.measured_at <= ?');
      params.push(`${query.data.to}T23:59:59.999Z`);
    }
    params.push(Math.min(query.data.limit ?? 1000, 2000));
    const measurements = all<MeasurementRow>(
      ctx.db,
      `${MEASUREMENT_SELECT} WHERE ${where.join(' AND ')} ORDER BY m.measured_at DESC, m.created_at DESC LIMIT ?`,
      params,
    ).map(mapMeasurement);
    return { measurements };
  });

  app.post('/api/measurements', async (request, reply) => {
    const auth = request.authUser!;
    const parsed = z
      .object({
        metricId: z.string().min(1).max(40),
        value: z.number().finite().optional(),
        valueText: z.string().max(4000).optional(),
        measuredAt: z.string().optional(),
        note: z.string().max(2000).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) throw badRequest('Проверьте поля измерения', 'VALIDATION_ERROR', parsed.error.issues);
    const metric = getMetric(ctx.db, parsed.data.metricId);
    if (!metric) throw badRequest('Неизвестная метрика', 'UNKNOWN_METRIC');
    const id = insertMeasurement(ctx.db, {
      userId: auth.id,
      metricId: parsed.data.metricId,
      value: parsed.data.value,
      valueText: parsed.data.valueText,
      measuredAt: parsed.data.measuredAt,
      note: parsed.data.note,
      source: 'manual',
    });
    writeAudit(ctx.db, auth.id, 'measurement.create', 'measurement', id, { metricId: parsed.data.metricId });
    const row = get<MeasurementRow>(ctx.db, `${MEASUREMENT_SELECT} WHERE m.id = ? AND m.user_id = ?`, [id, auth.id])!;
    return reply.code(201).send({ measurement: mapMeasurement(row) });
  });

  app.delete('/api/measurements/:id', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const existing = get<{ id: string }>(ctx.db, 'SELECT id FROM measurements WHERE id = ? AND user_id = ?', [params.id, auth.id]);
    if (!existing) throw notFound('Измерение не найдено');
    run(ctx.db, 'DELETE FROM measurements WHERE id = ? AND user_id = ?', [params.id, auth.id]);
    writeAudit(ctx.db, auth.id, 'measurement.delete', 'measurement', params.id);
    return { deleted: true };
  });
}
