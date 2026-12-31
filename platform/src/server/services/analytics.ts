import { all, type Db } from '../db/client.js';
import { listDirections } from './catalog.js';
import { addDays, startOfWeek } from '../utils.js';
import { SLEEP_DURATION_METRIC_ID } from '../../shared/metrics.js';

interface TaskStatRow {
  id: string;
  due_date: string;
  status: string;
  progress: number;
  duration_min: number;
  direction_id: string;
  kind: string;
}

export interface TaskStats {
  total: number;
  scheduled: number;
  completed: number;
  partial: number;
  skipped: number;
  cancelled: number;
  evaluated: number;
  adherence: number;
  plannedMinutes: number;
  completedPlannedMinutes: number;
  byDirection: Array<{
    directionId: string;
    name: string;
    color: string;
    total: number;
    completed: number;
    partial: number;
    skipped: number;
    scheduled: number;
    evaluated: number;
    adherence: number;
  }>;
  byKind: Array<{ kind: string; total: number; completed: number; partial: number }>;
  weekly: Array<{
    weekStart: string;
    total: number;
    completed: number;
    partial: number;
    skipped: number;
    scheduled: number;
    evaluated: number;
    adherence: number;
  }>;
}

function weighted(row: TaskStatRow): number {
  if (row.status === 'completed') return 1;
  if (row.status === 'partial') return Math.max(0, Math.min(1, row.progress / 100));
  return 0;
}

function isEvaluated(row: TaskStatRow, asOf: string): boolean {
  return row.status !== 'scheduled' || row.due_date < asOf;
}

export function getTaskStats(db: Db, userId: string, from: string, to: string, asOf: string = to): TaskStats {
  const rows = all<TaskStatRow>(
    db,
    `SELECT ti.id, ti.due_date, ti.status, ti.progress, t.duration_min, t.direction_id, t.kind
     FROM task_instances ti JOIN tasks t ON t.id = ti.task_id
     WHERE ti.user_id = ? AND ti.due_date >= ? AND ti.due_date <= ?`,
    [userId, from, to],
  );
  const nonCancelled = rows.filter((row) => row.status !== 'cancelled');
  const count = (status: string) => nonCancelled.filter((row) => row.status === status).length;
  const evaluatedRows = nonCancelled.filter((row) => isEvaluated(row, asOf));
  const doneWeighted = evaluatedRows.reduce((sum, row) => sum + weighted(row), 0);
  const directions = listDirections(db);
  const byDirection = directions.map((direction) => {
    const list = nonCancelled.filter((row) => row.direction_id === direction.id);
    const completed = list.filter((row) => row.status === 'completed').length;
    const partial = list.filter((row) => row.status === 'partial').length;
    const skipped = list.filter((row) => row.status === 'skipped').length;
    const scheduled = list.filter((row) => row.status === 'scheduled').length;
    const evaluated = list.filter((row) => isEvaluated(row, asOf));
    const weightedCount = evaluated.reduce((sum, row) => sum + weighted(row), 0);
    return {
      directionId: direction.id,
      name: direction.name,
      color: direction.color,
      total: list.length,
      completed,
      partial,
      skipped,
      scheduled,
      evaluated: evaluated.length,
      adherence: evaluated.length ? weightedCount / evaluated.length : 0,
    };
  });
  const kinds = [...new Set(nonCancelled.map((row) => row.kind))].sort();
  const byKind = kinds.map((kind) => {
    const list = nonCancelled.filter((row) => row.kind === kind);
    return {
      kind,
      total: list.length,
      completed: list.filter((row) => row.status === 'completed').length,
      partial: list.filter((row) => row.status === 'partial').length,
    };
  });
  const weeks = new Map<string, TaskStatRow[]>();
  for (const row of nonCancelled) {
    const weekStart = startOfWeek(row.due_date);
    if (!weeks.has(weekStart)) weeks.set(weekStart, []);
    weeks.get(weekStart)!.push(row);
  }
  const weekly = [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, list]) => ({
      weekStart,
      total: list.length,
      completed: list.filter((row) => row.status === 'completed').length,
      partial: list.filter((row) => row.status === 'partial').length,
      skipped: list.filter((row) => row.status === 'skipped').length,
      scheduled: list.filter((row) => row.status === 'scheduled').length,
      evaluated: list.filter((row) => isEvaluated(row, asOf)).length,
      adherence: (() => {
        const evaluated = list.filter((row) => isEvaluated(row, asOf));
        return evaluated.length ? evaluated.reduce((sum, row) => sum + weighted(row), 0) / evaluated.length : 0;
      })(),
    }));
  return {
    total: rows.length,
    scheduled: count('scheduled'),
    completed: count('completed'),
    partial: count('partial'),
    skipped: count('skipped'),
    cancelled: rows.filter((row) => row.status === 'cancelled').length,
    evaluated: evaluatedRows.length,
    adherence: evaluatedRows.length ? doneWeighted / evaluatedRows.length : 0,
    plannedMinutes: nonCancelled.reduce((sum, row) => sum + row.duration_min, 0),
    completedPlannedMinutes: Math.round(nonCancelled.reduce((sum, row) => sum + row.duration_min * weighted(row), 0)),
    byDirection,
    byKind,
    weekly,
  };
}

export interface MeasurementSeriesPoint {
  id: string;
  value: number | null;
  valueText: string | null;
  measuredAt: string;
  note: string | null;
  source: string;
}

export function getMeasurementSeries(
  db: Db,
  userId: string,
  metricId: string,
  from?: string,
  to?: string,
): MeasurementSeriesPoint[] {
  const conditions = ['user_id = ?', 'metric_id = ?'];
  const params: string[] = [userId, metricId];
  if (from) {
    conditions.push('measured_at >= ?');
    params.push(`${from}T00:00:00.000Z`);
  }
  if (to) {
    conditions.push('measured_at <= ?');
    params.push(`${to}T23:59:59.999Z`);
  }
  return all<{
    id: string;
    value: number | null;
    value_text: string | null;
    measured_at: string;
    note: string | null;
    source: string;
  }>(
    db,
    `SELECT id, value, value_text, measured_at, note, source FROM measurements
     WHERE ${conditions.join(' AND ')} ORDER BY measured_at ASC, created_at ASC`,
    params,
  ).map((row) => ({
    id: row.id,
    value: row.value,
    valueText: row.value_text,
    measuredAt: row.measured_at,
    note: row.note,
    source: row.source,
  }));
}

export function getLatestMeasurements(db: Db, userId: string, limit = 200) {
  const rows = all<{
    id: string;
    metric_id: string;
    value: number | null;
    value_text: string | null;
    measured_at: string;
    note: string | null;
    source: string;
    metric_name: string;
    metric_unit: string;
    metric_frequency: string;
    metric_origin: string;
    metric_status: string;
    metric_evidence_grade: string | null;
    metric_is_validated: number;
    direction_id: string | null;
  }>(
    db,
    `SELECT m.id, m.metric_id, m.value, m.value_text, m.measured_at, m.note, m.source,
       mt.name AS metric_name, mt.unit AS metric_unit, mt.frequency AS metric_frequency,
       mt.origin AS metric_origin, mt.status AS metric_status, mt.evidence_grade AS metric_evidence_grade,
       mt.is_validated AS metric_is_validated, mt.direction_id
     FROM measurements m JOIN metrics mt ON mt.id = m.metric_id
     WHERE m.user_id = ? ORDER BY m.measured_at DESC, m.created_at DESC LIMIT ?`,
    [userId, limit],
  );
  const seen = new Set<string>();
  const latest = [];
  for (const row of rows) {
    if (seen.has(row.metric_id)) continue;
    seen.add(row.metric_id);
    latest.push({
      id: row.id,
      metricId: row.metric_id,
      value: row.value,
      valueText: row.value_text,
      measuredAt: row.measured_at,
      note: row.note,
      source: row.source,
      metricName: row.metric_name,
      metricUnit: row.metric_unit,
      metricFrequency: row.metric_frequency,
      metricOrigin: row.metric_origin,
      metricStatus: row.metric_status,
      metricEvidenceGrade: row.metric_evidence_grade,
      metricValidated: Boolean(row.metric_is_validated),
      directionId: row.direction_id,
    });
  }
  return latest;
}

export function getSelfRatingOverview(db: Db, userId: string) {
  const directions = listDirections(db);
  const selfMetrics = all<{ id: string; direction_id: string | null }>(
    db,
    "SELECT id, direction_id FROM metrics WHERE origin = 'platform:self-rating'",
  );
  const metricByDirection = new Map(selfMetrics.map((metric) => [metric.direction_id, metric.id]));
  const rows = all<{ metric_id: string; value: number | null; measured_at: string }>(
    db,
    `SELECT metric_id, value, measured_at FROM measurements
     WHERE user_id = ? AND metric_id IN (SELECT id FROM metrics WHERE origin = 'platform:self-rating')
     ORDER BY measured_at ASC, created_at ASC`,
    [userId],
  );
  return directions.map((direction) => {
    const metricId = metricByDirection.get(direction.id);
    const points = rows.filter((row) => row.metric_id === metricId && row.value !== null);
    const first = points.length ? points[0].value : null;
    const latest = points.length ? points[points.length - 1].value : null;
    return {
      directionId: direction.id,
      directionName: direction.name,
      color: direction.color,
      metricId,
      firstValue: first,
      latestValue: latest,
      absoluteChange: first !== null && latest !== null ? latest - first : null,
      points: points.map((point) => ({ value: point.value, measuredAt: point.measured_at })),
      note: 'Самооценка по шкале 0–10; невалидированный самоотчёт, не диагностическая шкала.',
    };
  });
}

export function getGoalsSummary(db: Db, userId: string) {
  const rows = all<{ status: string; count: number }>(
    db,
    'SELECT status, COUNT(*) AS count FROM goals WHERE user_id = ? GROUP BY status',
    [userId],
  );
  const byStatus: Record<string, number> = {};
  for (const row of rows) byStatus[row.status] = row.count;
  return {
    total: rows.reduce((sum, row) => sum + row.count, 0),
    active: byStatus.active ?? 0,
    completed: byStatus.completed ?? 0,
    paused: byStatus.paused ?? 0,
    archived: byStatus.archived ?? 0,
  };
}

export function getChallengeSummary(db: Db, userId: string, from?: string, to?: string) {
  const conditions = ['user_id = ?'];
  const params: string[] = [userId];
  if (from) {
    conditions.push('started_at >= ?');
    params.push(`${from}T00:00:00.000Z`);
  }
  if (to) {
    conditions.push('started_at <= ?');
    params.push(`${to}T23:59:59.999Z`);
  }
  const rows = all<{ status: string; passed: number | null }>(
    db,
    `SELECT status, passed FROM challenge_attempts WHERE ${conditions.join(' AND ')}`,
    params,
  );
  return {
    total: rows.length,
    active: rows.filter((row) => row.status === 'active').length,
    completed: rows.filter((row) => row.status === 'completed').length,
    partial: rows.filter((row) => row.status === 'partial').length,
    abandoned: rows.filter((row) => row.status === 'abandoned').length,
    passed: rows.filter((row) => row.passed === 1).length,
  };
}

export function buildPeriodReport(
  db: Db,
  userId: string,
  from: string,
  to: string,
  periodLabel: string,
  timezone: string,
) {
  const taskStats = getTaskStats(db, userId, from, to);
  const selfRating = getSelfRatingOverview(db, userId);
  const goals = getGoalsSummary(db, userId);
  const challenges = getChallengeSummary(db, userId, from, to);
  const sleepSeries = getMeasurementSeries(db, userId, SLEEP_DURATION_METRIC_ID, from, to).filter((point) => point.value !== null);
  const fatigueSeries = getMeasurementSeries(db, userId, 'S05', from, to).filter((point) => point.value !== null);
  const adverse = getMeasurementSeries(db, userId, 'X04', from, to);
  const average = (values: Array<number | null>) => {
    const list = values.filter((value): value is number => value !== null);
    return list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null;
  };
  return {
    label: periodLabel,
    from,
    to,
    timezone,
    generatedAt: new Date().toISOString(),
    tasks: taskStats,
    selfRatings: selfRating,
    goals,
    challenges,
    sleep: { average: average(sleepSeries.map((point) => point.value)), points: sleepSeries.length },
    fatigue: { average: average(fatigueSeries.map((point) => point.value)), points: fatigueSeries.length },
    adverseEvents: { count: adverse.length, note: 'Записи нежелательных событий; отсутствие записи не доказывает отсутствие вреда.' },
    notes: [
      'Показатели представлены в собственных единицах; общий рейтинг личности не рассчитывается.',
      'AI-интерпретации не смешиваются с фактическими вычислениями.',
    ],
  };
}

export function recentRecommendationText(created: string): string {
  return created;
}

export function defaultOverviewWindow(today: string, days: number): { from: string; to: string } {
  return { from: addDays(today, -(days - 1)), to: today };
}
