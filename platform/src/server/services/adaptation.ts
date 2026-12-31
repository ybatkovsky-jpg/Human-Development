import { all, get, run, type Db } from '../db/client.js';
import { badRequest, notFound } from '../errors.js';
import { addDays, localDate, newId, nowIso, parseJson, startOfWeek } from '../utils.js';
import { getProfileByUserId } from './users.js';
import {
  ensureTaskInstances,
  generateProgram,
  getProgramRow,
  getProgramVersion,
  parseProgramContent,
} from './program.js';
import { SLEEP_DURATION_METRIC_ID, SLEEP_QUALITY_METRIC_ID } from '../../shared/metrics.js';

interface RecommendationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  explanation: string;
  action_json: string;
  status: string;
  source: string;
  dedupe_key: string;
  created_at: string;
  decided_at: string | null;
}

interface InstanceStatusRow {
  status: string;
}

interface NumericMeasurementRow {
  value: number | null;
}

export interface RecommendationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  explanation: string;
  action: Record<string, unknown>;
  status: string;
  source: string;
  createdAt: string;
  decidedAt: string | null;
}

export function mapRecommendation(row: RecommendationRow): RecommendationDto {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    explanation: row.explanation,
    action: parseJson<Record<string, unknown>>(row.action_json, {}),
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
  };
}

export function getRecommendation(db: Db, userId: string, id: string): RecommendationRow | undefined {
  return get<RecommendationRow>(db, 'SELECT * FROM recommendations WHERE id = ? AND user_id = ?', [id, userId]);
}

export function listRecommendations(db: Db, userId: string, status?: string): RecommendationRow[] {
  if (status) {
    return all<RecommendationRow>(db, 'SELECT * FROM recommendations WHERE user_id = ? AND status = ? ORDER BY created_at DESC', [
      userId,
      status,
    ]);
  }
  return all<RecommendationRow>(db, 'SELECT * FROM recommendations WHERE user_id = ? ORDER BY created_at DESC', [userId]);
}

export function maybeCreateAdaptationSuggestion(db: Db, userId: string, now = new Date()): RecommendationRow | null {
  const profile = getProfileByUserId(db, userId);
  const program = getProgramRow(db, userId);
  if (!profile || !program || !program.active_version_id) return null;
  const version = getProgramVersion(db, program.active_version_id);
  if (!version) return null;
  const content = parseProgramContent(version);
  const timeZone = profile.timezone;
  const today = localDate(now, timeZone);
  const weekKey = startOfWeek(today);
  const dedupeKey = `adaptation:${weekKey}`;
  const existingPending = get<RecommendationRow>(
    db,
    "SELECT * FROM recommendations WHERE user_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1",
    [userId],
  );
  if (existingPending) return null;
  const existingThisWeek = get<RecommendationRow>(db, 'SELECT * FROM recommendations WHERE user_id = ? AND dedupe_key = ?', [
    userId,
    dedupeKey,
  ]);
  if (existingThisWeek) return null;

  const windowStart = addDays(today, -14);
  const instances = all<InstanceStatusRow>(
    db,
    `SELECT status FROM task_instances WHERE user_id = ? AND due_date >= ? AND due_date < ? AND status != 'cancelled'`,
    [userId, windowStart, today],
  );
  if (instances.length < 5) return null;
  const completed = instances.filter((row) => row.status === 'completed').length;
  const partial = instances.filter((row) => row.status === 'partial').length;
  const adherence = (completed + partial * 0.5) / instances.length;

  const recentFrom = `${addDays(today, -7)}T00:00:00.000Z`;
  const fatigueRows = all<NumericMeasurementRow>(
    db,
    `SELECT value FROM measurements WHERE user_id = ? AND metric_id = 'S05' AND measured_at >= ? AND value IS NOT NULL ORDER BY measured_at DESC LIMIT 20`,
    [userId, recentFrom],
  );
  const sleepDurationRows = all<NumericMeasurementRow>(
    db,
    `SELECT value FROM measurements WHERE user_id = ? AND metric_id = ? AND measured_at >= ? AND value IS NOT NULL ORDER BY measured_at DESC LIMIT 20`,
    [userId, SLEEP_DURATION_METRIC_ID, recentFrom],
  );
  const sleepQualityRows = all<NumericMeasurementRow>(
    db,
    `SELECT value FROM measurements WHERE user_id = ? AND metric_id = ? AND measured_at >= ? AND value IS NOT NULL ORDER BY measured_at DESC LIMIT 20`,
    [userId, SLEEP_QUALITY_METRIC_ID, recentFrom],
  );
  const adverse = get<{ count: number }>(
    db,
    `SELECT COUNT(*) AS count FROM measurements WHERE user_id = ? AND metric_id = 'X04' AND measured_at >= ?`,
    [userId, recentFrom],
  );
  const avg = (rows: NumericMeasurementRow[]) => {
    const values = rows.map((row) => row.value).filter((value): value is number => typeof value === 'number');
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  };
  const avgFatigue = avg(fatigueRows);
  const avgSleepDuration = avg(sleepDurationRows);
  const avgSleepQuality = avg(sleepQualityRows);
  const hasAdverse = (adverse?.count ?? 0) > 0;
  const highFatigue = avgFatigue !== null && avgFatigue >= 7;
  const lowSleepDuration = avgSleepDuration !== null && avgSleepDuration < 6;
  const lowSleepQuality = avgSleepQuality !== null && avgSleepQuality <= 4;
  const difficultyRows = all<{ difficulty: number | null }>(
    db,
    `SELECT difficulty FROM task_results WHERE user_id = ? AND created_at >= ? AND difficulty IS NOT NULL ORDER BY created_at DESC LIMIT 30`,
    [userId, `${addDays(today, -14)}T00:00:00.000Z`],
  );
  const difficultyValues = difficultyRows.map((row) => row.difficulty).filter((value): value is number => value !== null);
  const avgDifficulty = difficultyValues.length
    ? difficultyValues.reduce((sum, value) => sum + value, 0) / difficultyValues.length
    : null;

  const currentBudget = Number(content.budgetMinutes) || profile.daily_minutes;
  const available = profile.daily_minutes;
  let type: 'reduce_load' | 'recovery' | 'increase_challenge' | null = null;
  let newBudget = currentBudget;
  let title = '';
  let body = '';
  if (lowSleepDuration || lowSleepQuality || highFatigue || hasAdverse) {
    type = 'recovery';
    newBudget = Math.max(15, Math.round((currentBudget * 0.8) / 5) * 5);
    title = 'Восстановление: уменьшить объём на 20%';
    const reasons = [
      lowSleepDuration ? `средняя продолжительность сна ${avgSleepDuration!.toFixed(1)} ч` : null,
      lowSleepQuality ? `среднее субъективное качество сна ${avgSleepQuality!.toFixed(1)}/10` : null,
      highFatigue ? `средняя усталость ${avgFatigue!.toFixed(1)}/10` : null,
      hasAdverse ? 'зафиксировано нежелательное событие' : null,
    ].filter(Boolean);
    body = `За последнюю неделю: ${reasons.join(', ')}. Предлагаю уменьшить ежедневный бюджет до ${newBudget} минут и сохранить безопасный минимум. Это пороги платформы, не диагноз.`;
  } else if (adherence < 0.8) {
    type = 'reduce_load';
    newBudget = Math.max(15, Math.round((currentBudget * 0.8) / 5) * 5);
    title = 'Упростить программу';
    body = `Соблюдение за последние две недели — ${(adherence * 100).toFixed(0)}%. Предлагаю уменьшить ежедневный бюджет до ${newBudget} минут и оставить минимальную привычку.`;
  } else if (
    avgDifficulty !== null &&
    avgDifficulty <= 4 &&
    currentBudget + 15 <= available &&
    instances.length >= 8 &&
    sleepDurationRows.length >= 3 &&
    sleepQualityRows.length >= 3 &&
    fatigueRows.length >= 3 &&
    avgSleepDuration !== null &&
    avgSleepQuality !== null &&
    avgFatigue !== null &&
    !lowSleepDuration &&
    !lowSleepQuality &&
    !highFatigue &&
    !hasAdverse
  ) {
    type = 'increase_challenge';
    newBudget = currentBudget + 15;
    title = 'Можно немного увеличить практику';
    body = `Соблюдение ${(adherence * 100).toFixed(0)}%, средняя сложность ${avgDifficulty.toFixed(1)}/10. За неделю есть не менее трёх записей продолжительности сна, качества сна и усталости; по проектным порогам тревожных сигналов нет. Предлагаю увеличить бюджет до ${newBudget} минут; решение остаётся за вами.`;
  }
  if (!type) return null;

  const explanation = JSON.stringify({
    rule: 'adaptation_engine_v1',
    windowDays: 14,
    adherence,
    completed,
    partial,
    total: instances.length,
    avgFatigue,
    avgSleepDurationHours: avgSleepDuration,
    avgSleepQuality,
    observationCounts: {
      sleepDuration: sleepDurationRows.length,
      sleepQuality: sleepQualityRows.length,
      fatigue: fatigueRows.length,
    },
    avgDifficulty,
    hasAdverse,
    currentBudget,
    newBudget,
    availableDailyMinutes: available,
    note: 'Это детерминированное предложение по проектным порогам, не медицинская рекомендация. Изменение не применяется без согласия пользователя; новая версия вступит в силу со следующего дня.',
  });
  const id = newId();
  const nowIsoValue = nowIso();
  run(
    db,
    `INSERT INTO recommendations (id, user_id, type, title, body, explanation, action_json, status, source, dedupe_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'adaptation', ?, ?)`,
    [
      id,
      userId,
      type,
      title,
      body,
      explanation,
      JSON.stringify({ type, budgetMinutes: newBudget, currentBudgetMinutes: currentBudget, effectivePolicy: 'next_day' }),
      dedupeKey,
      nowIsoValue,
    ],
  );
  return getRecommendation(db, userId, id) ?? null;
}

export function acceptRecommendation(db: Db, userId: string, id: string): { recommendation: RecommendationDto; programVersionId?: string } {
  const row = getRecommendation(db, userId, id);
  if (!row) throw notFound('Рекомендация не найдена');
  if (row.status !== 'pending') throw badRequest('Рекомендация уже обработана', 'RECOMMENDATION_ALREADY_DECIDED');
  const action = parseJson<{ type?: string; budgetMinutes?: number }>(row.action_json, {});
  let programVersionId: string | undefined;
  if (action.type && ['reduce_load', 'recovery', 'increase_challenge'].includes(action.type)) {
    const program = getProgramRow(db, userId);
    if (!program || !program.active_version_id) throw badRequest('Активная программа не найдена', 'PROGRAM_NOT_FOUND');
    const currentVersion = getProgramVersion(db, program.active_version_id);
    if (!currentVersion) throw badRequest('Версия программы не найдена', 'PROGRAM_NOT_FOUND');
    const content = parseProgramContent(currentVersion);
    const requestedBudget = Number(action.budgetMinutes ?? content.budgetMinutes);
    if (!Number.isFinite(requestedBudget)) throw badRequest('Некорректный бюджет адаптации', 'INVALID_ADAPTATION');
    const profile = getProfileByUserId(db, userId);
    const budget = Math.max(15, Math.min(requestedBudget, profile?.daily_minutes ?? requestedBudget, 240));
    const now = new Date();
    const today = localDate(now, profile?.timezone ?? 'UTC');
    const effectiveFrom = addDays(today, 1);
    ensureTaskInstances(db, userId, { throughDays: 2, now });
    const result = generateProgram(db, userId, {
      budgetMinutes: budget,
      priorities: content.priorities,
      effectiveFrom,
      createdBy: 'adaptation',
      changeReason: row.title,
    });
    programVersionId = result.version.id;
    ensureTaskInstances(db, userId, { throughDays: 14, now });
    run(
      db,
      `INSERT OR IGNORE INTO notifications (id, user_id, type, title, body, link, dedupe_key, created_at)
       VALUES (?, ?, 'system', ?, ?, '/app/program', ?, ?)`,
      [
        newId(),
        userId,
        'Программа обновлена',
        `Новая версия программы вступит в силу ${effectiveFrom}. Бюджет: ${budget} минут.`,
        `adaptation:${result.version.id}`,
        nowIso(),
      ],
    );
  }
  const decidedAt = nowIso();
  run(db, "UPDATE recommendations SET status = 'accepted', decided_at = ? WHERE id = ? AND user_id = ?", [
    decidedAt,
    id,
    userId,
  ]);
  return { recommendation: mapRecommendation(getRecommendation(db, userId, id)!), programVersionId };
}

export function dismissRecommendation(db: Db, userId: string, id: string): RecommendationDto {
  const row = getRecommendation(db, userId, id);
  if (!row) throw notFound('Рекомендация не найдена');
  if (row.status !== 'pending') throw badRequest('Рекомендация уже обработана', 'RECOMMENDATION_ALREADY_DECIDED');
  run(db, "UPDATE recommendations SET status = 'dismissed', decided_at = ? WHERE id = ? AND user_id = ?", [
    nowIso(),
    id,
    userId,
  ]);
  return mapRecommendation(getRecommendation(db, userId, id)!);
}
