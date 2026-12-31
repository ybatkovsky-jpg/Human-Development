import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all, get } from '../db/client.js';
import { badRequest, notFound } from '../errors.js';
import { listChallenges, listDirections, listExercises, listMetrics, getDirection } from '../services/catalog.js';
import {
  buildPeriodReport,
  getChallengeSummary,
  getGoalsSummary,
  getLatestMeasurements,
  getMeasurementSeries,
  getSelfRatingOverview,
  getTaskStats,
} from '../services/analytics.js';
import { listRecommendations, mapRecommendation } from '../services/adaptation.js';
import {
  ensureTaskInstances,
  getProgramRow,
  getProgramVersion,
  parseProgramContent,
  versionEffectiveOn,
} from '../services/program.js';
import { getProfileByUserId } from '../services/users.js';
import { getTaskInstance } from './tasks.js';
import { addDays, localDate, monthBounds, startOfWeek } from '../utils.js';
import { SLEEP_DURATION_METRIC_ID } from '../../shared/metrics.js';

function profileSelfRatingMap(db: Parameters<typeof all>[0], userId: string) {
  return new Map(
    all<{ direction_id: string; priority: number; self_rating: number | null; self_goal: string | null; notes: string | null }>(
      db,
      'SELECT * FROM direction_profiles WHERE user_id = ?',
      [userId],
    ).map((row) => [row.direction_id, row]),
  );
}

export function registerInsightRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/dashboard', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    ensureTaskInstances(ctx.db, auth.id, { throughDays: 14 });
    const program = getProgramRow(ctx.db, auth.id);
    let programView: Record<string, unknown> | null = null;
    if (program) {
      const version = versionEffectiveOn(ctx.db, program.id, today)
        ?? (program.active_version_id ? getProgramVersion(ctx.db, program.active_version_id) : undefined);
      if (version) {
        const content = parseProgramContent(version);
        programView = {
          id: program.id,
          title: program.title,
          startDate: program.start_date,
          endDate: program.end_date,
          version: version.version,
          effectiveFrom: version.effective_from,
          budgetMinutes: content.budgetMinutes,
          priorities: content.priorities,
        };
      }
    }
    const ids = all<{ id: string }>(
      ctx.db,
      "SELECT id FROM task_instances WHERE user_id = ? AND due_date = ? AND status != 'cancelled' ORDER BY created_at",
      [auth.id, today],
    );
    const tasksToday = ids
      .map((row) => getTaskInstance(ctx.db, auth.id, row.id))
      .filter((task): task is NonNullable<typeof task> => Boolean(task));
    const directionProfiles = profileSelfRatingMap(ctx.db, auth.id);
    const ratingOverview = getSelfRatingOverview(ctx.db, auth.id);
    const ratingsByDirection = new Map(ratingOverview.map((item) => [item.directionId, item.latestValue]));
    const directions = listDirections(ctx.db).map((direction) => ({
      ...direction,
      priority: directionProfiles.get(direction.id)?.priority ?? 0,
      selfRating: ratingsByDirection.get(direction.id) ?? null,
    }));
    const recommendation = listRecommendations(ctx.db, auth.id, 'pending')[0];
    const unread = get<{ count: number }>(
      ctx.db,
      "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_status = 'unread'",
      [auth.id],
    )?.count ?? 0;
    const weekStats = getTaskStats(ctx.db, auth.id, addDays(today, -6), today);
    const todaySummary = {
      total: tasksToday.length,
      scheduled: tasksToday.filter((task) => task.status === 'scheduled').length,
      completed: tasksToday.filter((task) => task.status === 'completed').length,
      partial: tasksToday.filter((task) => task.status === 'partial').length,
      skipped: tasksToday.filter((task) => task.status === 'skipped').length,
      plannedMinutes: tasksToday.reduce((sum, task) => sum + task.durationMin, 0),
    };
    return {
      today,
      timezone: profile.timezone,
      onboardingRequired: !profile.onboarding_completed_at,
      program: programView,
      tasksToday,
      todaySummary,
      weekly: weekStats,
      directions,
      goalsSummary: getGoalsSummary(ctx.db, auth.id),
      recommendation: recommendation ? mapRecommendation(recommendation) : null,
      notifications: { unread },
      recentMeasurements: getLatestMeasurements(ctx.db, auth.id, 8),
      aiConfigured: ctx.config.aiConfigured,
    };
  });

  app.get('/api/analytics/overview', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const query = z.object({ days: z.coerce.number().int().min(7).max(365).default(30) }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный период аналитики', 'VALIDATION_ERROR');
    const to = localDate(new Date(), profile.timezone);
    const from = addDays(to, -(query.data.days - 1));
    const taskStats = getTaskStats(ctx.db, auth.id, from, to);
    const sleep = getMeasurementSeries(ctx.db, auth.id, SLEEP_DURATION_METRIC_ID, from, to).filter((point) => point.value !== null);
    const fatigue = getMeasurementSeries(ctx.db, auth.id, 'S05', from, to).filter((point) => point.value !== null);
    const avg = (points: Array<{ value: number | null }>) => {
      const values = points.map((point) => point.value).filter((value): value is number => value !== null);
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    };
    return {
      days: query.data.days,
      from,
      to,
      timezone: profile.timezone,
      taskStats,
      selfRatings: getSelfRatingOverview(ctx.db, auth.id),
      sleep: { average: avg(sleep), points: sleep, metricId: SLEEP_DURATION_METRIC_ID, note: 'Продолжительность сна в часах из отдельной платформенной метрики; смешанная X03 не интерпретируется как часы. Не диагностическая норма.' },
      fatigue: { average: avg(fatigue), points: fatigue, metricId: 'S05', note: 'Субъективная усталость 0–10; не диагноз.' },
      latestMeasurements: getLatestMeasurements(ctx.db, auth.id, 200),
      goals: getGoalsSummary(ctx.db, auth.id),
      challenges: getChallengeSummary(ctx.db, auth.id, from, to),
      notes: [
        'Графики используют родные единицы; один общий индекс личности не рассчитывается.',
        'Самооценка 0–10 — платформенный невалидированный самоотчёт.',
      ],
    };
  });

  app.get('/api/reports', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const query = z
      .object({
        period: z.enum(['week', 'month', 'quarter', 'year']).default('week'),
        date: z.string().optional(),
      })
      .safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный период отчёта', 'VALIDATION_ERROR');
    const anchor = localDate(query.data.date ? new Date(`${query.data.date}T12:00:00Z`) : new Date(), profile.timezone);
    if (Number.isNaN(Date.parse(`${anchor}T00:00:00Z`))) throw badRequest('Некорректная дата отчёта', 'INVALID_DATE');
    let from: string;
    let label: string;
    if (query.data.period === 'week') {
      from = startOfWeek(anchor);
      label = 'Неделя';
    } else if (query.data.period === 'month') {
      from = monthBounds(anchor).from;
      label = 'Месяц';
    } else if (query.data.period === 'quarter') {
      const month = Number(anchor.slice(5, 7));
      const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1;
      from = `${anchor.slice(0, 4)}-${String(quarterStartMonth).padStart(2, '0')}-01`;
      label = 'Квартал';
    } else {
      from = `${anchor.slice(0, 4)}-01-01`;
      label = 'Год';
    }
    return buildPeriodReport(ctx.db, auth.id, from, anchor, label, profile.timezone);
  });

  app.get('/api/history', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const query = z.object({ days: z.coerce.number().int().min(1).max(730).default(90) }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный период истории', 'VALIDATION_ERROR');
    const today = localDate(new Date(), profile.timezone);
    const from = addDays(today, -(query.data.days - 1));
    const ids = all<{ id: string }>(
      ctx.db,
      `SELECT id FROM task_instances WHERE user_id = ? AND due_date >= ? AND due_date <= ?
       ORDER BY due_date DESC, created_at DESC LIMIT 500`,
      [auth.id, from, today],
    );
    const tasks = ids
      .map((row) => getTaskInstance(ctx.db, auth.id, row.id))
      .filter((task): task is NonNullable<typeof task> => Boolean(task));
    return { from, to: today, tasks, note: 'История заданий и результатов. Измерения доступны отдельно.' };
  });

  app.get('/api/directions', async (request) => {
    const auth = request.authUser!;
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const stats = getTaskStats(ctx.db, auth.id, addDays(today, -29), today);
    const directionProfiles = profileSelfRatingMap(ctx.db, auth.id);
    const errors: string[] = [];
    const ratings = getSelfRatingOverview(ctx.db, auth.id);
    const byDirectionStats = new Map(stats.byDirection.map((item) => [item.directionId, item]));
    const ratingMap = new Map(ratings.map((item) => [item.directionId, item.latestValue]));
    const directions = listDirections(ctx.db).map((direction) => {
      let goals = 0;
      let exerciseCount = 0;
      let metricCount = 0;
      try {
        goals = get<{ count: number }>(
          ctx.db,
          "SELECT COUNT(*) AS count FROM goals WHERE user_id = ? AND direction_id = ? AND status = 'active'",
          [auth.id, direction.id],
        )?.count ?? 0;
        exerciseCount = get<{ count: number }>(
          ctx.db,
          'SELECT COUNT(*) AS count FROM exercises WHERE direction_id = ? AND is_active = 1',
          [direction.id],
        )?.count ?? 0;
        metricCount = get<{ count: number }>(
          ctx.db,
          'SELECT COUNT(*) AS count FROM metrics WHERE direction_id = ?',
          [direction.id],
        )?.count ?? 0;
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
      return {
        ...direction,
        priority: directionProfiles.get(direction.id)?.priority ?? 0,
        selfRating: ratingMap.get(direction.id) ?? null,
        selfGoal: directionProfiles.get(direction.id)?.self_goal ?? null,
        activeGoals: goals,
        exerciseCount,
        metricCount,
        recentTaskStats: byDirectionStats.get(direction.id) ?? null,
      };
    });
    return { directions, note: 'Все данные относятся только к текущему пользователю.', errors };
  });

  app.get('/api/directions/:slug', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ slug: z.string().min(1) }).parse(request.params);
    const direction = getDirection(ctx.db, params.slug);
    if (!direction) throw notFound('Направление не найдено');
    const profile = getProfileByUserId(ctx.db, auth.id)!;
    const today = localDate(new Date(), profile.timezone);
    const directionProfile = get<{ priority: number; self_rating: number | null; self_goal: string | null; notes: string | null }>(
      ctx.db,
      'SELECT priority, self_rating, self_goal, notes FROM direction_profiles WHERE user_id = ? AND direction_id = ?',
      [auth.id, direction.id],
    );
    const metrics = listMetrics(ctx.db, direction.id).map((metric) => ({
      ...metric,
      series: getMeasurementSeries(ctx.db, auth.id, metric.id).slice(-24),
      latest: getMeasurementSeries(ctx.db, auth.id, metric.id).slice(-1)[0] ?? null,
    }));
    const stats = getTaskStats(ctx.db, auth.id, addDays(today, -29), today).byDirection.find(
      (item) => item.directionId === direction.id,
    );
    const goals = all<Record<string, unknown>>(
      ctx.db,
      "SELECT * FROM goals WHERE user_id = ? AND direction_id = ? AND status = 'active' ORDER BY created_at DESC",
      [auth.id, direction.id],
    );
    const ratings = getSelfRatingOverview(ctx.db, auth.id).find((item) => item.directionId === direction.id);
    return {
      direction,
      directionProfile: {
        priority: directionProfile?.priority ?? 0,
        selfRating: ratings?.latestValue ?? directionProfile?.self_rating ?? null,
        selfGoal: directionProfile?.self_goal ?? null,
        notes: directionProfile?.notes ?? null,
      },
      selfRating: ratings ?? null,
      exercises: listExercises(ctx.db, { directionId: direction.id }),
      metrics,
      goals,
      challenges: listChallenges(ctx.db, direction.id),
      recentTaskStats: stats ?? null,
      researchNote:
        'Данные направления показывают происхождение и статус; платформенные практики не входят в исходную базу 40 упражнений.',
    };
  });
}
