import { all, get, run, transaction, type Db } from '../db/client.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { addDays, localDate, newId, nowIso, parseJson, startOfWeek } from '../utils.js';
import { getProfileByUserId } from './users.js';
import {
  ensureTaskInstances,
  generateProgramWithinTransaction,
  getProgramRow,
  getProgramVersion,
  latestVersionForProgram,
  parseProgramContent,
  versionEffectiveOn,
} from './program.js';
import { SLEEP_DURATION_METRIC_ID, SLEEP_QUALITY_METRIC_ID } from '../../shared/metrics.js';
import { metricNumericRange } from '../../shared/measurement-rules.js';

const FATIGUE_METRIC_ID = 'S05';
const ADVERSE_EVENT_METRIC_ID = 'X04';
const OBSERVATION_WINDOW_DAYS = 7;
const MIN_OBSERVATION_DAYS_FOR_INCREASE = 3;
// Project data-quality thresholds, not medically validated cut-offs.
const FATIGUE_HIGH_THRESHOLD = 7;
const SLEEP_DURATION_LOW_THRESHOLD = 6;
const SLEEP_QUALITY_LOW_THRESHOLD = 4;

export type AdaptationType = 'reduce_load' | 'recovery' | 'increase_challenge';
const ADAPTATION_TYPES = new Set<string>(['reduce_load', 'recovery', 'increase_challenge']);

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

interface DatedNumericRow {
  value: number | null;
  measured_at: string;
  created_at: string;
}

interface DatedTextRow {
  value_text: string | null;
  measured_at: string;
}

interface DailyObservation {
  day: string;
  value: number;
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

export interface AdaptationCandidate {
  type: AdaptationType;
  title: string;
  body: string;
  currentBudget: number;
  newBudget: number;
  programId: string;
  programVersionId: string;
  programVersion: number;
  explanation: Record<string, unknown>;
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

function numericRows(
  db: Db,
  userId: string,
  metricId: string,
  fromIso: string,
  toIso: string,
): DatedNumericRow[] {
  return all<DatedNumericRow>(
    db,
    `SELECT value, measured_at, created_at FROM measurements
     WHERE user_id = ? AND metric_id = ? AND measured_at >= ? AND measured_at < ?
     ORDER BY measured_at ASC, created_at ASC`,
    [userId, metricId, fromIso, toIso],
  );
}

interface ObservationAnalysis {
  latestByDay: DailyObservation[];
  allValues: number[];
  dayCount: number;
}

/**
 * Converts raw rows into at most one "latest" observation per local calendar
 * day while retaining every valid value for adverse-signal detection. An
 * adverse morning reading therefore stays visible even if a normal evening
 * reading is added; observationCounts count distinct local days, not rows.
 * Out-of-range values and measurements with a timestamp after `now` are
 * ignored.
 */
function analyzeObservations(
  rows: DatedNumericRow[],
  metricId: string,
  timeZone: string,
  fromDay: string,
  toDay: string,
  now: Date,
): ObservationAnalysis {
  const range = metricNumericRange(metricId);
  const byDay = new Map<string, { value: number; order: string }>();
  const days = new Set<string>();
  const allValues: number[] = [];
  for (const row of rows) {
    if (typeof row.value !== 'number' || !Number.isFinite(row.value)) continue;
    if (!range || row.value < range.min || row.value > range.max) continue;
    const parsed = new Date(row.measured_at);
    if (Number.isNaN(parsed.getTime())) continue;
    if (parsed.getTime() > now.getTime()) continue;
    const day = localDate(parsed, timeZone);
    if (day < fromDay || day > toDay) continue;
    days.add(day);
    allValues.push(row.value);
    const order = `${row.measured_at}|${row.created_at}`;
    const existing = byDay.get(day);
    if (!existing || order >= existing.order) byDay.set(day, { value: row.value, order });
  }
  return {
    latestByDay: [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, entry]) => ({ day, value: entry.value })),
    allValues,
    dayCount: days.size,
  };
}

function hasAdverseEvent(
  db: Db,
  userId: string,
  timeZone: string,
  fromDay: string,
  toDay: string,
  fromIso: string,
  toIso: string,
  now: Date,
): boolean {
  const rows = all<DatedTextRow>(
    db,
    `SELECT value_text, measured_at FROM measurements
     WHERE user_id = ? AND metric_id = ? AND measured_at >= ? AND measured_at < ?
     ORDER BY measured_at ASC, created_at ASC`,
    [userId, ADVERSE_EVENT_METRIC_ID, fromIso, toIso],
  );
  for (const row of rows) {
    if (typeof row.value_text !== 'string' || row.value_text.trim().length === 0) continue;
    const parsed = new Date(row.measured_at);
    if (Number.isNaN(parsed.getTime())) continue;
    if (parsed.getTime() > now.getTime()) continue;
    const day = localDate(parsed, timeZone);
    if (day >= fromDay && day <= toDay) return true;
  }
  return false;
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function last(values: number[]): number | null {
  return values.length ? values[values.length - 1] : null;
}

/**
 * Deterministic adaptation evaluation shared by suggestion creation and
 * acceptance. Everything is recalculated from current data, so a pending
 * recommendation can never apply stale grounds for a load increase.
 */
export function evaluateAdaptationSuggestion(db: Db, userId: string, now = new Date()): AdaptationCandidate | null {
  const profile = getProfileByUserId(db, userId);
  const program = getProgramRow(db, userId);
  if (!profile || !program || !program.active_version_id) return null;
  const timeZone = profile.timezone;
  const today = localDate(now, timeZone);
  // The next version will replace the latest planned version (possibly a
  // pending one accepted earlier), so its budget is the correct baseline.
  const version = latestVersionForProgram(db, program.id) ?? getProgramVersion(db, program.active_version_id);
  if (!version) return null;
  const content = parseProgramContent(version);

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

  const observationFrom = addDays(today, -(OBSERVATION_WINDOW_DAYS - 1));
  const observationTo = today;
  // SQL bounds are deliberately wider than the local-day window; the exact
  // local calendar day is computed per row afterwards.
  const queryFrom = `${addDays(today, -(OBSERVATION_WINDOW_DAYS + 4))}T00:00:00.000Z`;
  const queryTo = `${addDays(today, 2)}T00:00:00.000Z`;
  const fatigueAnalysis = analyzeObservations(
    numericRows(db, userId, FATIGUE_METRIC_ID, queryFrom, queryTo),
    FATIGUE_METRIC_ID,
    timeZone,
    observationFrom,
    observationTo,
    now,
  );
  const sleepDurationAnalysis = analyzeObservations(
    numericRows(db, userId, SLEEP_DURATION_METRIC_ID, queryFrom, queryTo),
    SLEEP_DURATION_METRIC_ID,
    timeZone,
    observationFrom,
    observationTo,
    now,
  );
  const sleepQualityAnalysis = analyzeObservations(
    numericRows(db, userId, SLEEP_QUALITY_METRIC_ID, queryFrom, queryTo),
    SLEEP_QUALITY_METRIC_ID,
    timeZone,
    observationFrom,
    observationTo,
    now,
  );
  const fatigueDaily = fatigueAnalysis.latestByDay;
  const sleepDurationDaily = sleepDurationAnalysis.latestByDay;
  const sleepQualityDaily = sleepQualityAnalysis.latestByDay;
  const fatigueValues = fatigueDaily.map((item) => item.value);
  const sleepDurationValues = sleepDurationDaily.map((item) => item.value);
  const sleepQualityValues = sleepQualityDaily.map((item) => item.value);
  const avgFatigue = average(fatigueValues);
  const avgSleepDuration = average(sleepDurationValues);
  const avgSleepQuality = average(sleepQualityValues);
  const latestFatigue = last(fatigueValues);
  const latestSleepDuration = last(sleepDurationValues);
  const latestSleepQuality = last(sleepQualityValues);

  // Adverse signals are evaluated over every valid observation in the
  // window, not only over the last value of each day. A normal evening value
  // must not erase an adverse morning measurement.
  const adverseFatigue = fatigueAnalysis.allValues.some((value) => value >= FATIGUE_HIGH_THRESHOLD);
  const adverseSleepDuration = sleepDurationAnalysis.allValues.some((value) => value < SLEEP_DURATION_LOW_THRESHOLD);
  const adverseSleepQuality = sleepQualityAnalysis.allValues.some((value) => value <= SLEEP_QUALITY_LOW_THRESHOLD);
  const adverseEvent = hasAdverseEvent(
    db,
    userId,
    timeZone,
    observationFrom,
    observationTo,
    queryFrom,
    queryTo,
    now,
  );
  const hasAdverse = adverseFatigue || adverseSleepDuration || adverseSleepQuality || adverseEvent;

  const difficultyRows = all<{ difficulty: number | null }>(
    db,
    `SELECT difficulty FROM task_results WHERE user_id = ? AND created_at >= ? AND difficulty IS NOT NULL ORDER BY created_at DESC LIMIT 30`,
    [userId, `${addDays(today, -14)}T00:00:00.000Z`],
  );
  const difficultyValues = difficultyRows.map((row) => row.difficulty).filter((value): value is number => value !== null);
  const avgDifficulty = average(difficultyValues);

  const currentBudget = Number(content.budgetMinutes) || profile.daily_minutes;
  const available = profile.daily_minutes;
  const observationCounts = {
    sleepDuration: sleepDurationAnalysis.dayCount,
    sleepQuality: sleepQualityAnalysis.dayCount,
    fatigue: fatigueAnalysis.dayCount,
  };
  const sufficientObservations =
    observationCounts.sleepDuration >= MIN_OBSERVATION_DAYS_FOR_INCREASE
    && observationCounts.sleepQuality >= MIN_OBSERVATION_DAYS_FOR_INCREASE
    && observationCounts.fatigue >= MIN_OBSERVATION_DAYS_FOR_INCREASE;

  let type: AdaptationType | null = null;
  let newBudget = currentBudget;
  let title = '';
  let body = '';
  if (hasAdverse) {
    type = 'recovery';
    newBudget = Math.max(15, Math.round((currentBudget * 0.8) / 5) * 5);
    title = 'Восстановление: уменьшить объём на 20%';
    const formatAverage = (value: number | null, unit: string) => (value === null ? '' : ` (среднее ${value.toFixed(1)}${unit})`);
    const reasons = [
      adverseSleepDuration
        ? `есть дни со сном менее ${SLEEP_DURATION_LOW_THRESHOLD} ч${formatAverage(avgSleepDuration, ' ч')}`
        : null,
      adverseSleepQuality
        ? `есть дни с субъективным качеством сна ${SLEEP_QUALITY_LOW_THRESHOLD}/10 и ниже${formatAverage(avgSleepQuality, '/10')}`
        : null,
      adverseFatigue
        ? `есть дни с усталостью ${FATIGUE_HIGH_THRESHOLD}/10 и выше${formatAverage(avgFatigue, '/10')}`
        : null,
      adverseEvent ? 'зафиксировано нежелательное событие' : null,
    ].filter(Boolean);
    body = `За последние ${OBSERVATION_WINDOW_DAYS} дней: ${reasons.join(', ')}. Предлагаю уменьшить ежедневный бюджет до ${newBudget} минут и сохранить безопасный минимум. Это пороги платформы, не диагноз.`;
  } else if (adherence < 0.8) {
    type = 'reduce_load';
    newBudget = Math.max(15, Math.round((currentBudget * 0.8) / 5) * 5);
    title = 'Упростить программу';
    body = `Соблюдение за последние две недели — ${(adherence * 100).toFixed(0)}%. Предлагаю уменьшить ежедневный бюджет до ${newBudget} минут и оставить минимальную привычку.`;
  } else if (
    avgDifficulty !== null
    && avgDifficulty <= 4
    && currentBudget + 15 <= available
    && instances.length >= 8
    && sufficientObservations
    && !hasAdverse
    && avgSleepDuration !== null
    && avgSleepQuality !== null
    && avgFatigue !== null
    && latestSleepDuration !== null
    && latestSleepQuality !== null
    && latestFatigue !== null
  ) {
    type = 'increase_challenge';
    newBudget = currentBudget + 15;
    title = 'Можно немного увеличить практику';
    body = `Соблюдение ${(adherence * 100).toFixed(0)}%, средняя сложность ${avgDifficulty.toFixed(1)}/10. За последние ${OBSERVATION_WINDOW_DAYS} дней зафиксировано отдельных дней наблюдений: сон — ${observationCounts.sleepDuration}, качество сна — ${observationCounts.sleepQuality}, усталость — ${observationCounts.fatigue}. Все эти дни без тревожных сигналов; по проектным порогам данных достаточно. Предлагаю увеличить бюджет до ${newBudget} минут; решение остаётся за вами.`;
  }
  if (!type) return null;

  const explanation: Record<string, unknown> = {
    rule: 'adaptation_engine_v2',
    windowDays: 14,
    observationWindowDays: OBSERVATION_WINDOW_DAYS,
    adherence,
    completed,
    partial,
    total: instances.length,
    avgFatigue,
    latestFatigue,
    avgSleepDurationHours: avgSleepDuration,
    latestSleepDurationHours: latestSleepDuration,
    avgSleepQuality,
    latestSleepQuality,
    observationCounts,
    minimumObservationDaysForIncrease: MIN_OBSERVATION_DAYS_FOR_INCREASE,
    adverseSignals: {
      fatigue: adverseFatigue,
      sleepDuration: adverseSleepDuration,
      sleepQuality: adverseSleepQuality,
      adverseEvent,
    },
    avgDifficulty,
    hasAdverse,
    currentBudget,
    newBudget,
    availableDailyMinutes: available,
    programId: program.id,
    programVersionId: version.id,
    programVersion: version.version,
    evaluatedAt: now.toISOString(),
    note: 'Это детерминированное предложение по проектным порогам, не медицинская рекомендация. Изменение не применяется без согласия пользователя; новая версия вступит в силу со следующего дня. Решение пересчитывается в момент принятия.',
  };
  return {
    type,
    title,
    body,
    currentBudget,
    newBudget,
    programId: program.id,
    programVersionId: version.id,
    programVersion: version.version,
    explanation,
  };
}

export function maybeCreateAdaptationSuggestion(db: Db, userId: string, now = new Date()): RecommendationRow | null {
  const profile = getProfileByUserId(db, userId);
  const program = getProgramRow(db, userId);
  if (!profile || !program || !program.active_version_id) return null;
  const today = localDate(now, profile.timezone);
  const weekKey = `adaptation:${startOfWeek(today)}`;
  const existingPending = get<RecommendationRow>(
    db,
    "SELECT * FROM recommendations WHERE user_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1",
    [userId],
  );
  if (existingPending) return null;
  const existingThisWeek = all<RecommendationRow>(
    db,
    `SELECT * FROM recommendations
     WHERE user_id = ? AND dedupe_key LIKE ? AND status IN ('pending', 'accepted', 'dismissed')`,
    [userId, `${weekKey}%`],
  );
  if (existingThisWeek.length > 0) return null;

  const candidate = evaluateAdaptationSuggestion(db, userId, now);
  if (!candidate) return null;
  const existingKeys = all<{ dedupe_key: string }>(
    db,
    'SELECT dedupe_key FROM recommendations WHERE user_id = ? AND dedupe_key LIKE ?',
    [userId, `${weekKey}%`],
  );
  // Expired recommendations keep their row for audit, so a fresh calculation
  // in the same week uses the next key instead of colliding with the old one.
  const dedupeKey = existingKeys.length === 0 ? weekKey : `${weekKey}:${existingKeys.length + 1}`;
  const id = newId();
  const nowValue = nowIso();
  run(
    db,
    `INSERT INTO recommendations (id, user_id, type, title, body, explanation, action_json, status, source, dedupe_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', 'adaptation', ?, ?)`,
    [
      id,
      userId,
      candidate.type,
      candidate.title,
      candidate.body,
      JSON.stringify(candidate.explanation),
      JSON.stringify({
        type: candidate.type,
        budgetMinutes: candidate.newBudget,
        currentBudgetMinutes: candidate.currentBudget,
        effectivePolicy: 'next_day',
        programId: candidate.programId,
        programVersionId: candidate.programVersionId,
        programVersion: candidate.programVersion,
        evaluatedAt: candidate.explanation.evaluatedAt,
      }),
      dedupeKey,
      nowValue,
    ],
  );
  return getRecommendation(db, userId, id) ?? null;
}

function expirePendingRecommendation(db: Db, userId: string, id: string): void {
  run(
    db,
    "UPDATE recommendations SET status = 'expired', decided_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'",
    [nowIso(), id, userId],
  );
}

export function acceptRecommendation(db: Db, userId: string, id: string): { recommendation: RecommendationDto; programVersionId?: string } {
  const row = getRecommendation(db, userId, id);
  if (!row) throw notFound('Рекомендация не найдена');
  if (row.status !== 'pending') throw badRequest('Рекомендация уже обработана', 'RECOMMENDATION_ALREADY_DECIDED');
  const action = parseJson<{ type?: string; budgetMinutes?: number; programVersionId?: string }>(row.action_json, {});
  if (!action.type || !ADAPTATION_TYPES.has(action.type)) {
    run(db, "UPDATE recommendations SET status = 'accepted', decided_at = ? WHERE id = ? AND user_id = ?", [
      nowIso(),
      id,
      userId,
    ]);
    return { recommendation: mapRecommendation(getRecommendation(db, userId, id)!) };
  }
  const profile = getProfileByUserId(db, userId);
  const program = getProgramRow(db, userId);
  if (!profile || !program || !program.active_version_id) {
    throw badRequest('Активная программа не найдена', 'PROGRAM_NOT_FOUND');
  }
  const now = new Date();
  const today = localDate(now, profile.timezone);
  const currentVersion = latestVersionForProgram(db, program.id) ?? getProgramVersion(db, program.active_version_id);
  if (!currentVersion) throw badRequest('Версия программы не найдена', 'PROGRAM_NOT_FOUND');

  const stale: () => never = () => {
    expirePendingRecommendation(db, userId, id);
    throw conflict(
      'Рекомендация устарела: данные о состоянии или версия программы изменились. Дождитесь нового расчёта.',
      'RECOMMENDATION_STALE',
    );
  };
  if (action.programVersionId !== currentVersion.id) stale();
  const requestedBudget = Number(action.budgetMinutes);
  if (!Number.isFinite(requestedBudget)) stale();
  const candidate = evaluateAdaptationSuggestion(db, userId, now);
  if (
    !candidate
    || candidate.programVersionId !== currentVersion.id
    || candidate.type !== action.type
    || candidate.newBudget !== requestedBudget
  ) {
    stale();
  }
  const budget = Math.max(15, Math.min(candidate.newBudget, profile.daily_minutes, 240));
  const content = parseProgramContent(currentVersion);
  const effectiveFrom = addDays(today, 1);
  const decidedAt = nowIso();
  let programVersionId: string | undefined;
  transaction(db, () => {
    ensureTaskInstances(db, userId, { throughDays: 2, now });
    const result = generateProgramWithinTransaction(db, userId, {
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
    run(
      db,
      "UPDATE recommendations SET status = 'accepted', decided_at = ?, action_json = ? WHERE id = ? AND user_id = ? AND status = 'pending'",
      [
        decidedAt,
        JSON.stringify({
          ...action,
          createdProgramVersionId: result.version.id,
          createdProgramVersion: result.version.version,
        }),
        id,
        userId,
      ],
    );
  });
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

function isAdverseMeasurement(metricId: string, value: number | null | undefined): boolean {
  if (metricId === ADVERSE_EVENT_METRIC_ID) return true;
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (metricId === FATIGUE_METRIC_ID) return value >= FATIGUE_HIGH_THRESHOLD;
  if (metricId === SLEEP_DURATION_METRIC_ID) return value < SLEEP_DURATION_LOW_THRESHOLD;
  if (metricId === SLEEP_QUALITY_METRIC_ID) return value <= SLEEP_QUALITY_LOW_THRESHOLD;
  return false;
}

/**
 * Invalidate pending suggestions when new data arrives. Adverse data expires
 * every pending adaptation offer; any other measurement expires pending load
 * increases because their grounds must be recalculated.
 */
function pausePendingIncreaseAfterAdverseSignal(db: Db, userId: string, now: Date): boolean {
  const profile = getProfileByUserId(db, userId);
  const program = getProgramRow(db, userId);
  if (!profile || !program || !program.active_version_id) return false;
  const today = localDate(now, profile.timezone);
  const pending = latestVersionForProgram(db, program.id);
  const effective = versionEffectiveOn(db, program.id, today);
  if (!pending || !effective) return false;
  if (pending.id === effective.id || pending.effective_from <= today) return false;
  // A limitations replan after an accepted increase creates a version with
  // created_by='user' but keeps the increased budget. The guard must be based
  // on the actual future budget, not on who authored the version.
  const pendingContent = parseProgramContent(pending);
  const effectiveContent = parseProgramContent(effective);
  const pendingBudget = Number(pendingContent.budgetMinutes) || 0;
  const effectiveBudget = Number(effectiveContent.budgetMinutes) || 0;
  if (pendingBudget <= effectiveBudget) return false;

  // The increase was already accepted for tomorrow. A new adverse signal must
  // stop it from taking effect; supersede it with a version that preserves
  // the effective budget, then require a fresh recommendation confirmation.
  const budget = Math.max(15, Math.min(effectiveBudget, profile.daily_minutes, 240));
  const effectiveFrom = addDays(today, 1);
  generateProgramWithinTransaction(db, userId, {
    budgetMinutes: budget,
    priorities: effectiveContent.priorities,
    effectiveFrom,
    createdBy: 'system',
    changeReason: 'Увеличение нагрузки приостановлено: новое тревожное измерение',
  });
  run(
    db,
    `UPDATE recommendations SET status = 'expired', decided_at = ?
     WHERE user_id = ? AND status = 'accepted'
       AND json_extract(action_json, '$.createdProgramVersionId') = ?`,
    [nowIso(), userId, pending.id],
  );
  run(
    db,
    `INSERT OR IGNORE INTO notifications (id, user_id, type, title, body, link, dedupe_key, created_at)
     VALUES (?, ?, 'system', ?, ?, '/app/program', ?, ?)`,
    [
      newId(),
      userId,
      'Увеличение нагрузки приостановлено',
      `Новое тревожное измерение отменило вступающее в силу увеличение бюджета. Бюджет сохранён на уровне ${budget} минут; новая версия вступает в силу ${effectiveFrom}. Рекомендация пересчитана — подтвердите её отдельно, если она появится.`,
      `adaptation-paused:${pending.id}`,
      nowIso(),
    ],
  );
  maybeCreateAdaptationSuggestion(db, userId, now);
  return true;
}

export function expireStaleRecommendationsForNewData(
  db: Db,
  userId: string,
  input: { metricId: string; numericValue?: number | null },
): number {
  const decidedAt = nowIso();
  if (isAdverseMeasurement(input.metricId, input.numericValue)) {
    const expired = run(
      db,
      "UPDATE recommendations SET status = 'expired', decided_at = ? WHERE user_id = ? AND status = 'pending'",
      [decidedAt, userId],
    );
    pausePendingIncreaseAfterAdverseSignal(db, userId, new Date());
    return expired;
  }
  return run(
    db,
    "UPDATE recommendations SET status = 'expired', decided_at = ? WHERE user_id = ? AND status = 'pending' AND type = 'increase_challenge'",
    [decidedAt, userId],
  );
}
