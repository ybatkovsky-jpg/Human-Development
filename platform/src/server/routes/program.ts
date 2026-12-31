import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all } from '../db/client.js';
import { badRequest, conflict, notFound } from '../errors.js';
import {
  ensureTaskInstances,
  getProgramRow,
  getProgramVersion,
  latestVersionForProgram,
  parseProgramContent,
  proposedReplanBudget,
  replanProgramWithConstraints,
  versionEffectiveOn,
} from '../services/program.js';
import { getProfileByUserId } from '../services/users.js';
import { addDays, daysBetween, isValidDateString, localDate, parseJson } from '../utils.js';
import {
  LIMITATION_CODES,
  limitationsExcludingDirection,
  normalizeExcludedExerciseIds,
  normalizeLimitations,
  readStoredConstraints,
} from '../../shared/constraints.js';
import { getExercise } from '../services/catalog.js';
import { writeAudit } from '../services/audit.js';

export function registerProgramRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post('/api/program/replan', async (request) => {
    const auth = request.authUser!;
    const parsed = z
      .object({
        confirm: z.literal(true),
        limitations: z.array(z.enum(LIMITATION_CODES)).min(1).max(LIMITATION_CODES.length),
        excludedExerciseIds: z.array(z.string().min(2).max(40)).max(100).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      throw badRequest('Подтвердите пересмотр программы и проверьте ограничения', 'VALIDATION_ERROR', parsed.error.issues);
    }
    const limitations = normalizeLimitations(parsed.data.limitations);
    if (limitations.length === 0) {
      throw badRequest('Укажите хотя бы одно ограничение или «Нет известных ограничений».', 'LIMITATIONS_REQUIRED');
    }
    if (!getProgramRow(ctx.db, auth.id)) {
      throw conflict('Сначала создайте программу', 'PROGRAM_NOT_FOUND');
    }
    let excludedExerciseIds: string[] | undefined;
    if (parsed.data.excludedExerciseIds !== undefined) {
      excludedExerciseIds = normalizeExcludedExerciseIds(parsed.data.excludedExerciseIds);
      for (const id of excludedExerciseIds) {
        if (!getExercise(ctx.db, id)) throw badRequest(`Неизвестная практика: ${id}`, 'UNKNOWN_EXERCISE');
      }
    }
    const result = replanProgramWithConstraints(ctx.db, auth.id, {
      limitations,
      excludedExerciseIds,
    });
    writeAudit(ctx.db, auth.id, 'program.replan.constraints', 'program_version', result.version.id, {
      version: result.version.version,
      effectiveFrom: result.effectiveFrom,
      pausedTasks: result.pausedTasks,
      limitations,
    });
    return {
      ok: true,
      programVersionId: result.version.id,
      programVersion: result.version.version,
      effectiveFrom: result.effectiveFrom,
      pausedTasks: result.pausedTasks,
      limitations,
      blockedDirections: result.content.blockedDirections ?? [],
    };
  });

  app.get('/api/program', async (request) => {
    const auth = request.authUser!;
    const program = getProgramRow(ctx.db, auth.id);
    if (!program) return { program: null, pendingVersion: null };
    ensureTaskInstances(ctx.db, auth.id, { throughDays: 14 });
    const query = z.object({ date: z.string().optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректная дата просмотра программы', 'VALIDATION_ERROR');
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const viewDate = query.data.date ?? today;
    if (!isValidDateString(viewDate)) throw badRequest('Некорректная дата просмотра программы', 'INVALID_DATE');
    const version =
      versionEffectiveOn(ctx.db, program.id, viewDate)
      ?? latestVersionForProgram(ctx.db, program.id)
      ?? (program.active_version_id ? getProgramVersion(ctx.db, program.active_version_id) : undefined);
    if (!version) throw notFound('Версия программы не найдена');
    const content = parseProgramContent(version);
    const latest = latestVersionForProgram(ctx.db, program.id);
    const latestContent = latest ? parseProgramContent(latest) : content;
    const plannedBudgetMinutes = proposedReplanBudget(
      Number(latestContent.budgetMinutes) || profile.daily_minutes,
      profile.daily_minutes,
    );
    const currentWeekIndex = Math.max(0, Math.min(content.weeks.length - 1, Math.floor(daysBetween(program.start_date, viewDate) / 7)));
    const storedConstraints = readStoredConstraints(parseJson<Record<string, unknown>>(profile.constraints_json, {}));
    const currentLimitations = storedConstraints.limitations;
    const currentExcludedExerciseIds = storedConstraints.excludedExerciseIds;
    const currentBlockedDirections = [...limitationsExcludingDirection(currentLimitations).entries()]
      .map(([directionId, reason]) => ({ directionId, reason }));

    // The visible week is assembled day by day from the version effective on
    // that date. After a replan the current day may still use the old version
    // (with explicitly paused items) while coming days already use the new one.
    const weekStart = addDays(program.start_date, currentWeekIndex * 7);
    const weekEndCandidate = addDays(weekStart, 6);
    const weekEnd = weekEndCandidate > program.end_date ? program.end_date : weekEndCandidate;
    const mergedDays = [];
    for (let date = weekStart; date <= weekEnd; date = addDays(date, 1)) {
      const dayVersion = versionEffectiveOn(ctx.db, program.id, date);
      if (!dayVersion) continue;
      const dayContent = parseProgramContent(dayVersion);
      const dayWeekIndex = Math.floor(daysBetween(program.start_date, date) / 7);
      const dayWeek = dayContent.weeks.find((week) => week.weekIndex === dayWeekIndex);
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      const day = dayWeek?.days.find((item) => item.weekday === weekday);
      if (!day) continue;
      const instanceRows = all<{ exercise_id: string | null; status: string }>(
        ctx.db,
        `SELECT t.exercise_id, ti.status FROM task_instances ti JOIN tasks t ON t.id = ti.task_id
         WHERE ti.user_id = ? AND ti.due_date = ? AND t.program_version_id = ?`,
        [auth.id, date, dayVersion.id],
      );
      const statusesByExercise = new Map<string, Set<string>>();
      for (const row of instanceRows) {
        if (!row.exercise_id) continue;
        const statuses = statusesByExercise.get(row.exercise_id) ?? new Set<string>();
        statuses.add(row.status);
        statusesByExercise.set(row.exercise_id, statuses);
      }
      const items = day.items.map((item) => {
        const statuses = statusesByExercise.get(item.exerciseId);
        const paused = Boolean(statuses?.has('cancelled'))
          && ![...(statuses ?? [])].some((status) => status !== 'cancelled');
        return { ...item, paused };
      });
      const pausedMinutes = items.filter((item) => item.paused).reduce((sum, item) => sum + item.minutes, 0);
      const activeMinutes = items.filter((item) => !item.paused).reduce((sum, item) => sum + item.minutes, 0);
      mergedDays.push({
        ...day,
        date,
        version: dayVersion.version,
        effectiveVersionId: dayVersion.id,
        items,
        // original version total, paused minutes and actual active assignment
        // duration are exposed separately so the UI never counts paused time
        // as an active plan.
        plannedTotalMinutes: day.totalMinutes,
        pausedMinutes,
        totalMinutes: activeMinutes,
      });
    }
    const currentWeek = { ...content.weeks[currentWeekIndex], days: mergedDays };
    const versions = all<{ version: number; effective_from: string; change_reason: string | null; created_at: string }>(
      ctx.db,
      'SELECT version, effective_from, change_reason, created_at FROM program_versions WHERE program_id = ? ORDER BY version DESC',
      [program.id],
    );
    return {
      program: {
        id: program.id,
        title: program.title,
        status: program.status,
        startDate: program.start_date,
        endDate: program.end_date,
        today,
        viewDate,
        activeVersionId: version.id,
        version: version.version,
        effectiveFrom: version.effective_from,
        changeReason: version.change_reason,
      },
      pendingVersion: latest && latest.effective_from > today && latest.id !== version.id
        ? {
          id: latest.id,
          version: latest.version,
          effectiveFrom: latest.effective_from,
          changeReason: latest.change_reason,
          createdAt: latest.created_at,
          budgetMinutes: latestContent.budgetMinutes,
        }
        : null,
      currentWeekIndex,
      currentWeek,
      budgetMinutes: content.budgetMinutes,
      plannedBudgetMinutes,
      priorities: content.priorities,
      notes: content.notes,
      limitations: currentLimitations,
      excludedExerciseIds: currentExcludedExerciseIds,
      blockedDirections: currentBlockedDirections,
      versionHistory: versions.map((row) => ({
        version: row.version,
        effectiveFrom: row.effective_from,
        changeReason: row.change_reason,
        createdAt: row.created_at,
      })),
    };
  });
}
