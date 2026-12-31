import { all, get, run, transaction, type Db } from '../db/client.js';
import { listDirections, listExercises, getExercise, type ExerciseDto } from './catalog.js';
import { addDays, daysBetween, hashString, localDate, newId, nowIso, parseJson } from '../utils.js';
import {
  limitationExclusionReason,
  limitationsExcludingDirection,
  normalizeExcludedExerciseIds,
  normalizeLimitations,
  readStoredConstraints,
  type LimitationCode,
} from '../../shared/constraints.js';

export type TaskKind = 'daily' | 'periodic' | 'one_off' | 'extra' | 'complex' | 'project';

export interface ProgramItem {
  exerciseId: string;
  minutes: number;
  kind: TaskKind;
  reason: 'focus' | 'priority';
}

export interface ProgramDay {
  weekday: number;
  focusDirectionId: string;
  items: ProgramItem[];
  totalMinutes: number;
}

export interface ProgramWeek {
  weekIndex: number;
  days: ProgramDay[];
}

export interface ProgramContent {
  schema: 1;
  startDate: string;
  endDate: string;
  budgetMinutes: number;
  priorities: string[];
  weeks: ProgramWeek[];
  generatedAt: string;
  notes: string[];
  limitations?: LimitationCode[];
  excludedExerciseIds?: string[];
  blockedDirections?: Array<{ directionId: string; reason: string }>;
}

export interface ProgramRow {
  id: string;
  user_id: string;
  title: string;
  status: string;
  start_date: string;
  end_date: string;
  active_version_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProgramVersionRow {
  id: string;
  program_id: string;
  version: number;
  content_json: string;
  rationale: string | null;
  created_by: string;
  change_reason: string | null;
  effective_from: string;
  created_at: string;
}

export interface TaskRow {
  id: string;
  user_id: string;
  program_version_id: string | null;
  direction_id: string;
  exercise_id: string | null;
  title: string;
  instructions: string;
  kind: TaskKind;
  duration_min: number;
  weekday: number | null;
  week_index: number;
  item_key: string | null;
  checklist_json: string;
  metadata_json: string;
  active: number;
  created_at: string;
}

const FOCUS_BY_WEEKDAY: string[] = [
  'practical', // Sunday
  'physical', // Monday
  'intellectual', // Tuesday
  'psychological', // Wednesday
  'moral', // Thursday
  'social', // Friday
  'creative', // Saturday
];

const PROGRAM_LENGTH_DAYS = 90;

function taskKindFor(exercise: ExerciseDto, primary: boolean): TaskKind {
  if (!primary) return 'extra';
  const isDaily = /ежедневно/i.test(exercise.frequency ?? '');
  if (isDaily) return 'daily';
  if (['creative', 'practical'].includes(exercise.directionId) && /проект/i.test(exercise.name)) return 'project';
  return 'periodic';
}

function pickExercise(
  pool: ExerciseDto[],
  seed: number,
  maxMinutes: number,
  excludeIds: Set<string>,
): ExerciseDto | undefined {
  const fitting = pool
    .filter((exercise) => exercise.durationMin <= maxMinutes && !excludeIds.has(exercise.id))
    .sort((a, b) => a.durationMin - b.durationMin || a.id.localeCompare(b.id));
  if (fitting.length > 0) return fitting[Math.abs(seed) % fitting.length];
  return undefined;
}

export function buildProgramContent(
  db: Db,
  params: {
    userId: string;
    budgetMinutes: number;
    priorities: string[];
    startDate: string;
    endDate: string;
    limitations?: LimitationCode[];
    excludedExerciseIds?: string[];
  },
): ProgramContent {
  const directions = listDirections(db);
  const validIds = new Set(directions.map((direction) => direction.id));
  if (!validIds.has('physical') || directions.length !== 7) {
    throw new Error('Catalog directions are missing; seed the catalog first');
  }
  const priorities = [...new Set(params.priorities.filter((id) => validIds.has(id)))];
  if (priorities.length === 0) throw new Error('At least one priority direction is required');

  const exercises = listExercises(db);
  const limitations = normalizeLimitations(params.limitations);
  const excludedExerciseIds = normalizeExcludedExerciseIds(params.excludedExerciseIds);
  const blockedDirections = [...limitationsExcludingDirection(limitations).entries()].map(([directionId, reason]) => ({
    directionId,
    reason,
  }));
  const allowedExercises = exercises.filter(
    (exercise) => !limitationExclusionReason(exercise, limitations, excludedExerciseIds),
  );
  const pools = new Map<string, ExerciseDto[]>();
  for (const direction of directions) {
    pools.set(direction.id, allowedExercises.filter((exercise) => exercise.directionId === direction.id));
  }
  const userSeed = hashString(params.userId);
  const weeks: ProgramWeek[] = [];
  const weekCount = Math.ceil(PROGRAM_LENGTH_DAYS / 7);

  for (let weekIndex = 0; weekIndex < weekCount; weekIndex += 1) {
    const days: ProgramDay[] = [];
    const allowedWeekdays = new Set<number>();
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(params.startDate, weekIndex * 7 + offset);
      if (date > params.endDate) break;
      allowedWeekdays.add(new Date(`${date}T00:00:00Z`).getUTCDay());
    }
    for (let weekday = 0; weekday < 7; weekday += 1) {
      if (!allowedWeekdays.has(weekday)) continue;
      const focusDirectionId = FOCUS_BY_WEEKDAY[weekday];
      const pool = pools.get(focusDirectionId) ?? [];
      const selected = new Set<string>();
      const items: ProgramItem[] = [];
      let remaining = params.budgetMinutes;
      const reserveForExtra = params.budgetMinutes >= 30 ? 5 : 0;
      const primaryMax = Math.max(1, params.budgetMinutes - reserveForExtra);
      const primarySeed = userSeed + weekIndex * 31 + weekday * 17 + focusDirectionId.length;
      const primary =
        pickExercise(
          pool,
          primarySeed,
          primaryMax,
          selected,
        ) ?? pickExercise(pool, primarySeed, params.budgetMinutes, selected);
      if (primary) {
        items.push({
          exerciseId: primary.id,
          minutes: primary.durationMin,
          kind: taskKindFor(primary, true),
          reason: 'focus',
        });
        selected.add(primary.id);
        remaining -= primary.durationMin;
      }

      const maxItems = 4;
      let extraIndex = 0;
      while (remaining >= 5 && items.length < maxItems) {
        let added = false;
        for (let offset = 0; offset < priorities.length; offset += 1) {
          const directionId = priorities[(extraIndex + offset + weekIndex + weekday) % priorities.length];
          const extraPool = pools.get(directionId) ?? [];
          const extra = pickExercise(
            extraPool,
            userSeed + weekIndex * 13 + weekday * 11 + extraIndex * 7 + offset,
            remaining,
            selected,
          );
          if (extra && extra.durationMin <= remaining) {
            items.push({
              exerciseId: extra.id,
              minutes: extra.durationMin,
              kind: taskKindFor(extra, false),
              reason: 'priority',
            });
            selected.add(extra.id);
            remaining -= extra.durationMin;
            extraIndex += 1;
            added = true;
            break;
          }
        }
        if (!added) break;
      }

      days.push({
        weekday,
        focusDirectionId,
        items,
        totalMinutes: items.reduce((sum, item) => sum + item.minutes, 0),
      });
    }
    weeks.push({ weekIndex, days });
  }

  return {
    schema: 1,
    startDate: params.startDate,
    endDate: params.endDate,
    budgetMinutes: params.budgetMinutes,
    priorities,
    weeks,
    generatedAt: nowIso(),
    notes: [
      'Seven directions rotate as weekly focus days; chosen priorities receive additional tasks.',
      'Program content is generated locally. It is a practice hypothesis (status D), not a validated dose or medical prescription.',
      'The daily total is capped by the user budget; task durations are not inflated automatically.',
      'A practice is never shortened to fit the budget: exercises whose protocol exceeds the available time are not assigned.',
      ...(limitations.length > 0
        ? ['Structured limitations and your exclusions were applied before assigning practices. Restricted practices are not assigned automatically.']
        : []),
    ],
    limitations,
    excludedExerciseIds,
    blockedDirections,
  };
}

function createTasksForVersion(
  db: Db,
  userId: string,
  programVersionId: string,
  content: ProgramContent,
): number {
  let count = 0;
  const now = nowIso();
  const directions = new Map(listDirections(db).map((direction) => [direction.id, direction]));
  for (const week of content.weeks) {
    for (const day of week.days) {
      day.items.forEach((item, index) => {
        const exercise = getExercise(db, item.exerciseId);
        if (!exercise) return;
        const direction = directions.get(exercise.directionId);
        const kind = item.kind;
        const checklist =
          kind === 'project'
            ? ['Сделать запланированный этап', 'Записать результат и следующий шаг']
            : [];
        run(
          db,
          `INSERT INTO tasks (
             id, user_id, program_version_id, direction_id, exercise_id, title, instructions, kind,
             duration_min, weekday, week_index, item_key, checklist_json, metadata_json, active, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            newId(),
            userId,
            programVersionId,
            exercise.directionId,
            exercise.id,
            exercise.name,
            `${exercise.protocol}${exercise.safety ? `\n\nБезопасность: ${exercise.safety}` : ''}`,
            kind,
            item.minutes,
            day.weekday,
            week.weekIndex,
            `${week.weekIndex}:${day.weekday}:${index}:${item.exerciseId}`,
            JSON.stringify(checklist),
            JSON.stringify({
              reason: item.reason,
              directionName: direction?.name ?? null,
              exerciseMetric: exercise.metric,
              origin: exercise.origin,
            }),
            now,
          ],
        );
        count += 1;
      });
    }
  }
  return count;
}

export function getProgramRow(db: Db, userId: string): ProgramRow | undefined {
  return get<ProgramRow>(db, "SELECT * FROM programs WHERE user_id = ? AND status = 'active' LIMIT 1", [userId]);
}

export function getProgramVersion(db: Db, versionId: string): ProgramVersionRow | undefined {
  return get<ProgramVersionRow>(db, 'SELECT * FROM program_versions WHERE id = ?', [versionId]);
}

export function latestVersionForProgram(db: Db, programId: string): ProgramVersionRow | undefined {
  return get<ProgramVersionRow>(
    db,
    'SELECT * FROM program_versions WHERE program_id = ? ORDER BY version DESC LIMIT 1',
    [programId],
  );
}

export function versionEffectiveOn(db: Db, programId: string, date: string): ProgramVersionRow | undefined {
  return get<ProgramVersionRow>(
    db,
    `SELECT * FROM program_versions
     WHERE program_id = ? AND effective_from <= ?
     ORDER BY effective_from DESC, version DESC LIMIT 1`,
    [programId, date],
  );
}

export interface GenerateProgramOptions {
  budgetMinutes: number;
  priorities: string[];
  startDate?: string;
  effectiveFrom?: string;
  changeReason?: string;
  createdBy?: string;
}

export function generateProgram(
  db: Db,
  userId: string,
  options: GenerateProgramOptions,
): { program: ProgramRow; version: ProgramVersionRow; content: ProgramContent; tasksCreated: number } {
  return transaction(db, () => generateProgramWithinTransaction(db, userId, options));
}

export function generateProgramWithinTransaction(
  db: Db,
  userId: string,
  options: GenerateProgramOptions,
): { program: ProgramRow; version: ProgramVersionRow; content: ProgramContent; tasksCreated: number } {
  const now = nowIso();
  const timeZone =
    get<{ timezone: string }>(db, 'SELECT timezone FROM profiles WHERE user_id = ?', [userId])?.timezone ?? 'UTC';
  const today = localDate(new Date(), timeZone);
  const startDate = options.startDate ?? today;
  const endDate = addDays(startDate, PROGRAM_LENGTH_DAYS - 1);
  const effectiveFrom = options.effectiveFrom ?? startDate;

  {
    const existing = getProgramRow(db, userId);
    let programId: string;
    if (existing) {
      programId = existing.id;
    } else {
      programId = newId();
      run(
        db,
        `INSERT INTO programs (id, user_id, title, status, start_date, end_date, active_version_id, created_at, updated_at)
         VALUES (?, ?, ?, 'active', ?, ?, NULL, ?, ?)`,
        [programId, userId, 'Персональная программа 90 дней', startDate, endDate, now, now],
      );
    }
    const program = getProgramRow(db, userId)!;
    const versions = all<ProgramVersionRow>(db, 'SELECT * FROM program_versions WHERE program_id = ?', [programId]);
    const versionNumber = versions.reduce((max, row) => Math.max(max, row.version), 0) + 1;
    const storedConstraints = readStoredConstraints(
      parseJson<Record<string, unknown>>(
        get<{ constraints_json: string }>(db, 'SELECT constraints_json FROM profiles WHERE user_id = ?', [userId])
          ?.constraints_json,
        {},
      ),
    );
    const content = buildProgramContent(db, {
      userId,
      budgetMinutes: options.budgetMinutes,
      priorities: options.priorities,
      startDate: program.start_date,
      endDate: program.end_date,
      limitations: storedConstraints.limitations,
      excludedExerciseIds: storedConstraints.excludedExerciseIds,
    });
    const versionId = newId();
    run(
      db,
      `INSERT INTO program_versions (id, program_id, version, content_json, rationale, created_by, change_reason, effective_from, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        versionId,
        programId,
        versionNumber,
        JSON.stringify(content),
        'Программа построена из каталога упражнений проекта; дозы и выбор практик — экспериментальная гипотеза, не медицинское назначение.',
        options.createdBy ?? 'system',
        options.changeReason ?? (versionNumber === 1 ? 'Первичная программа после обследования' : 'Обновление программы'),
        effectiveFrom,
        now,
      ],
    );

    if (program.active_version_id) {
      run(db, 'UPDATE tasks SET active = 0 WHERE program_version_id = ? AND user_id = ?', [
        program.active_version_id,
        userId,
      ]);
      run(
        db,
        `UPDATE task_instances
         SET status = 'cancelled', updated_at = ?
         WHERE user_id = ? AND status = 'scheduled' AND due_date >= ?
           AND task_id IN (SELECT id FROM tasks WHERE program_version_id = ?)`,
        [now, userId, effectiveFrom, program.active_version_id],
      );
    }

    run(db, 'UPDATE programs SET active_version_id = ?, updated_at = ? WHERE id = ?', [versionId, now, programId]);
    const tasksCreated = createTasksForVersion(db, userId, versionId, content);
    const version = getProgramVersion(db, versionId)!;
    return { program: getProgramRow(db, userId)!, version, content, tasksCreated };
  }
}

export function ensureTaskInstances(
  db: Db,
  userId: string,
  options: { throughDays?: number; now?: Date } = {},
): number {
  const program = getProgramRow(db, userId);
  if (!program) return 0;
  const timeZone =
    get<{ timezone: string }>(db, 'SELECT timezone FROM profiles WHERE user_id = ?', [userId])?.timezone ?? 'UTC';
  const now = options.now ?? new Date();
  const today = localDate(now, timeZone);
  const throughDays = options.throughDays ?? 14;
  const endDate = [program.end_date, addDays(today, throughDays - 1)].sort()[0];
  const start = today > program.start_date ? today : program.start_date;
  if (start > endDate) return 0;
  const todayIso = nowIso();
  let created = 0;
  let cursor = start;
  while (cursor <= endDate) {
    const weekIndex = Math.floor(daysBetween(program.start_date, cursor) / 7);
    const version = versionEffectiveOn(db, program.id, cursor);
    if (version) {
      const weekday = new Date(`${cursor}T00:00:00Z`).getUTCDay();
      const tasks = all<TaskRow>(
        db,
        `SELECT * FROM tasks
         WHERE program_version_id = ? AND weekday = ? AND week_index = ? AND active = 1`,
        [version.id, weekday, weekIndex],
      );
      for (const task of tasks) {
        const dedupeKey = `${task.id}:${cursor}`;
        const result = run(
          db,
          `INSERT OR IGNORE INTO task_instances
             (id, task_id, user_id, due_date, status, progress, dedupe_key, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'scheduled', 0, ?, ?, ?)`,
          [newId(), task.id, userId, cursor, dedupeKey, todayIso, todayIso],
        );
        created += result;
      }
    }
    cursor = addDays(cursor, 1);
  }
  return created;
}

export function parseProgramContent(version: ProgramVersionRow): ProgramContent {
  return JSON.parse(version.content_json) as ProgramContent;
}

export function programWeekForDate(content: ProgramContent, date: string): ProgramWeek | undefined {
  const index = Math.floor(daysBetween(content.startDate, date) / 7);
  return content.weeks.find((week) => week.weekIndex === index);
}

export interface ReplanConstraintsResult {
  program: ProgramRow;
  version: ProgramVersionRow;
  content: ProgramContent;
  pausedTasks: number;
  effectiveFrom: string;
}

/**
 * Single server/UI rule for the budget a limitations replan would apply: keep
 * the planned version's budget, lower it to the profile cap if needed, and
 * never increase it. Replanning cannot raise a budget; that is a separate
 * adaptation decision.
 */
export function proposedReplanBudget(currentBudgetMinutes: number, profileDailyMinutes: number): number {
  return Math.max(15, Math.min(currentBudgetMinutes, profileDailyMinutes, 240));
}

export function replanProgramWithConstraints(
  db: Db,
  userId: string,
  options: { limitations: LimitationCode[]; excludedExerciseIds?: string[]; now?: Date },
): ReplanConstraintsResult {
  const profile = get<{ timezone: string; daily_minutes: number; constraints_json: string }>(
    db,
    'SELECT timezone, daily_minutes, constraints_json FROM profiles WHERE user_id = ?',
    [userId],
  );
  if (!profile) throw new Error('Profile not found');
  const currentProgram = getProgramRow(db, userId);
  if (!currentProgram?.active_version_id) throw new Error('Active program not found');
  const limitations = normalizeLimitations(options.limitations);
  if (limitations.length === 0) throw new Error('At least one limitation selection is required');
  const stored = readStoredConstraints(parseJson(profile.constraints_json, {}));
  const excludedExerciseIds = options.excludedExerciseIds === undefined
    ? stored.excludedExerciseIds
    : normalizeExcludedExerciseIds(options.excludedExerciseIds);
  const now = options.now ?? new Date();
  const today = localDate(now, profile.timezone);
  const effectiveFrom = addDays(today, 1);
  const nowText = nowIso();
  // Replan creates a version effective tomorrow. Its budget must be based on
  // the latest planned version (which may already be a pending adaptation),
  // never on the profile cap that a previous reduction deliberately lowered.
  const currentVersion = latestVersionForProgram(db, currentProgram.id)
    ?? getProgramVersion(db, currentProgram.active_version_id);
  if (!currentVersion) throw new Error('Active program version not found');
  const currentContent = parseProgramContent(currentVersion);
  // A limitations review must never undo a previously accepted budget
  // reduction. It can keep the current budget or lower it to the profile cap,
  // but an increase requires a separate adaptation decision.
  const budgetMinutes = proposedReplanBudget(currentContent.budgetMinutes, profile.daily_minutes);
  let pausedTasks = 0;
  const result = transaction(db, () => {
    const scheduled = all<{ id: string; exercise_id: string | null }>(
      db,
      `SELECT ti.id, t.exercise_id
       FROM task_instances ti JOIN tasks t ON t.id = ti.task_id
       WHERE ti.user_id = ? AND ti.status = 'scheduled' AND ti.due_date >= ?`,
      [userId, today],
    );
    const affected = scheduled.filter(
      (row) => row.exercise_id !== null
        && limitationExclusionReason({ id: row.exercise_id }, limitations, excludedExerciseIds) !== null,
    );
    run(db, 'UPDATE profiles SET constraints_json = ?, updated_at = ? WHERE user_id = ?', [
      JSON.stringify({ ...stored, limitations, excludedExerciseIds }),
      nowText,
      userId,
    ]);
    for (const row of affected) {
      run(
        db,
        "UPDATE task_instances SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ? AND status = 'scheduled'",
        [nowText, row.id, userId],
      );
    }
    run(
      db,
      "UPDATE recommendations SET status = 'expired', decided_at = ? WHERE user_id = ? AND status = 'pending'",
      [nowText, userId],
    );
    const futureIncrease = budgetMinutes > (
      Number(parseProgramContent(versionEffectiveOn(db, currentProgram.id, today) ?? currentVersion).budgetMinutes)
      || profile.daily_minutes
    );
    const generated = generateProgramWithinTransaction(db, userId, {
      budgetMinutes,
      priorities: currentContent.priorities,
      effectiveFrom,
      createdBy: 'user',
      changeReason: 'Пересмотр ограничений пользователем',
    });
    if (futureIncrease) {
      // Replan may author the next version, but an accepted load increase can
      // remain planned. Carry the recommendation link forward so an adverse
      // measurement can still find and cancel that increase.
      const accepted = all<{ id: string; action_json: string }>(
        db,
        "SELECT id, action_json FROM recommendations WHERE user_id = ? AND status = 'accepted'",
        [userId],
      );
      for (const recommendation of accepted) {
        const action = parseJson<Record<string, unknown>>(recommendation.action_json, {});
        if (action.createdProgramVersionId !== currentVersion.id) continue;
        run(db, 'UPDATE recommendations SET action_json = ? WHERE id = ? AND user_id = ?', [
          JSON.stringify({
            ...action,
            createdProgramVersionId: generated.version.id,
            createdProgramVersion: generated.version.version,
          }),
          recommendation.id,
          userId,
        ]);
      }
    }
    ensureTaskInstances(db, userId, { throughDays: 14, now });
    pausedTasks = affected.length;
    return generated;
  });
  return {
    program: result.program,
    version: result.version,
    content: result.content,
    pausedTasks,
    effectiveFrom,
  };
}

export function currentWeekDates(program: ProgramRow, date: string): { start: string; end: string } {
  const weekIndex = Math.max(0, Math.floor(daysBetween(program.start_date, date) / 7));
  const start = addDays(program.start_date, weekIndex * 7);
  const end = addDays(start, 6);
  return { start, end };
}
