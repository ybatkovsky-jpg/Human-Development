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
  replanProgramWithConstraints,
  versionEffectiveOn,
} from '../services/program.js';
import { getProfileByUserId } from '../services/users.js';
import { daysBetween, isValidDateString, localDate } from '../utils.js';
import { LIMITATION_CODES, normalizeExcludedExerciseIds, normalizeLimitations } from '../../shared/constraints.js';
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
    const currentWeekIndex = Math.max(0, Math.min(content.weeks.length - 1, Math.floor(daysBetween(program.start_date, viewDate) / 7)));
    const currentWeek = content.weeks[currentWeekIndex];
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
        }
        : null,
      currentWeekIndex,
      currentWeek,
      budgetMinutes: content.budgetMinutes,
      priorities: content.priorities,
      notes: content.notes,
      limitations: content.limitations ?? [],
      excludedExerciseIds: content.excludedExerciseIds ?? [],
      blockedDirections: content.blockedDirections ?? [],
      versionHistory: versions.map((row) => ({
        version: row.version,
        effectiveFrom: row.effective_from,
        changeReason: row.change_reason,
        createdAt: row.created_at,
      })),
    };
  });
}
