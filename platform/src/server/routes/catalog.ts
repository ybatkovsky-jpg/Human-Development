import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { badRequest, notFound } from '../errors.js';
import {
  getChallenge,
  getDirection,
  getExercise,
  getExerciseVersion,
  getMetric,
  listChallenges,
  listDirections,
  listExercises,
  listMetrics,
  listResearchHypotheses,
  listResearchSources,
  listSkills,
} from '../services/catalog.js';
import { catalogCounts } from '../db/seed.js';
import { PRIVACY_VERSION, TERMS_VERSION } from '../../shared/legal.js';

export function registerCatalogRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/health', async () => {
    return {
      status: 'ok',
      service: 'human-development-2',
      version: ctx.config.version,
      time: new Date().toISOString(),
      database: 'sqlite',
      counts: catalogCounts(ctx.db),
    };
  });

  app.get('/api/config', async () => {
    return {
      appName: 'HUMAN DEVELOPMENT 2.0',
      version: ctx.config.version,
      devAuthEnabled: ctx.config.allowDevAuth,
      privacyVersion: PRIVACY_VERSION,
      termsVersion: TERMS_VERSION,
      telegram: {
        botUsername: ctx.config.telegramBotUsername || null,
        authConfigured: Boolean(ctx.config.telegramBotToken),
        webhookConfigured: Boolean(ctx.config.telegramBotToken && ctx.config.telegramWebhookSecret),
      },
      ai: {
        provider: ctx.config.aiProvider,
        configured: ctx.config.aiConfigured,
        model: ctx.config.aiConfigured ? ctx.config.aiModel : null,
        error: ctx.config.aiConfigError,
      },
      schedule: {
        minDailyMinutes: 15,
        maxDailyMinutes: 240,
        recommendedOptions: [15, 30, 60, 90],
      },
    };
  });

  app.get('/api/catalog/directions', async () => ({ directions: listDirections(ctx.db) }));

  app.get('/api/catalog/directions/:idOrSlug', async (request) => {
    const params = z.object({ idOrSlug: z.string().min(1) }).parse(request.params);
    const direction = getDirection(ctx.db, params.idOrSlug);
    if (!direction) throw notFound('Направление не найдено');
    return {
      direction,
      exercises: listExercises(ctx.db, { directionId: direction.id }),
      metrics: listMetrics(ctx.db, direction.id),
    };
  });

  app.get('/api/catalog/metrics', async (request) => {
    const query = z.object({ directionId: z.string().optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр метрик', 'VALIDATION_ERROR');
    return { metrics: listMetrics(ctx.db, query.data.directionId) };
  });

  app.get('/api/catalog/metrics/:id', async (request) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const metric = getMetric(ctx.db, params.id);
    if (!metric) throw notFound('Метрика не найдена');
    return { metric };
  });

  app.get('/api/catalog/exercises', async (request) => {
    const query = z
      .object({
        directionId: z.string().optional(),
        q: z.string().max(200).optional(),
        platformOnly: z.enum(['true', 'false']).optional(),
        importedOnly: z.enum(['true', 'false']).optional(),
      })
      .safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр упражнений', 'VALIDATION_ERROR');
    const exercises = listExercises(ctx.db, {
      directionId: query.data.directionId,
      query: query.data.q,
      platformOnly: query.data.platformOnly === 'true',
      importedOnly: query.data.importedOnly === 'true',
    });
    return { exercises, summary: { total: exercises.length } };
  });

  app.get('/api/catalog/exercises/:id', async (request) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const exercise = getExercise(ctx.db, params.id);
    if (!exercise) throw notFound('Упражнение не найдено');
    return { exercise, version: getExerciseVersion(ctx.db, params.id, exercise.version) ?? null };
  });

  app.get('/api/catalog/challenges', async (request) => {
    const query = z.object({ directionId: z.string().optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр испытаний', 'VALIDATION_ERROR');
    return { challenges: listChallenges(ctx.db, query.data.directionId) };
  });

  app.get('/api/catalog/challenges/:id', async (request) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const challenge = getChallenge(ctx.db, params.id);
    if (!challenge) throw notFound('Испытание не найдено');
    return { challenge };
  });

  app.get('/api/catalog/research', async () => ({
    sources: listResearchSources(ctx.db),
    hypotheses: listResearchHypotheses(ctx.db),
    note:
      'Исходные материалы проекта. Статусы и ограничения сохранены; систематическая проверка и независимая научная приёмка не заявляются.',
  }));

  app.get('/api/catalog/skills', async (request) => {
    const query = z.object({ directionId: z.string().optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр навыков', 'VALIDATION_ERROR');
    return { skills: listSkills(ctx.db, query.data.directionId) };
  });
}
