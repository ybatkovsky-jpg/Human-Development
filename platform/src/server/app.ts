import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ZodError } from 'zod';
import { loadConfig, type AppConfig } from './config.js';
import { openDatabase, type Db } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { catalogCounts, seedCatalog } from './db/seed.js';
import { ApiError } from './errors.js';
import { makeAuthPreHandler } from './auth-hook.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerCatalogRoutes } from './routes/catalog.js';
import { registerTelegramRoutes } from './routes/telegram.js';
import { registerMeRoutes } from './routes/me.js';
import { registerOnboardingRoutes } from './routes/onboarding.js';
import { registerGoalRoutes } from './routes/goals.js';
import { registerMeasurementRoutes } from './routes/measurements.js';
import { registerTaskRoutes } from './routes/tasks.js';
import { registerProgramRoutes } from './routes/program.js';
import { registerRecommendationRoutes } from './routes/recommendations.js';
import { registerChallengeRoutes } from './routes/challenges.js';
import { registerInsightRoutes } from './routes/insights.js';
import { registerNotificationRoutes } from './routes/notifications.js';
import { registerAiRoutes } from './routes/ai.js';
import { startScheduler } from './services/notifications.js';
import type { AppContext } from './context.js';

export interface BuildOptions {
  skipScheduler?: boolean;
}

function publicErrorBody(error: ApiError) {
  return {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    },
  };
}

export async function buildApp(overrides: Partial<AppConfig> = {}, options: BuildOptions = {}): Promise<FastifyInstance> {
  const config = loadConfig(overrides);
  const db: Db = openDatabase(config.databasePath);
  try {
    runMigrations(db, config.migrationsDir);
    seedCatalog(db, config.seedDir);
  } catch (error) {
    db.close();
    throw error;
  }
  const ctx: AppContext = { config, db };
  const app = Fastify({
    logger:
      config.nodeEnv === 'test'
        ? false
        : {
            level: process.env.LOG_LEVEL ?? 'info',
          },
    bodyLimit: 1_000_000,
    trustProxy: false,
  });

  app.decorateRequest('authUser', null);

  if (!config.rateLimitDisabled) {
    await app.register(rateLimit, {
      global: true,
      max: 300,
      timeWindow: '1 minute',
      errorResponseBuilder: () => ({ error: { code: 'RATE_LIMITED', message: 'Слишком много запросов. Попробуйте позже.' } }),
    });
  }
  if (config.corsOrigin) {
    await app.register(cors, {
      origin: config.corsOrigin,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['content-type', 'authorization', 'x-telegram-init-data'],
    });
  }
  await app.register(helmet, {
    contentSecurityPolicy:
      config.nodeEnv === 'production'
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'", 'https://telegram.org'],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              fontSrc: ["'self'", 'data:'],
              frameAncestors: ["'self'", 'https://web.telegram.org', 'https://telegram.org'],
              baseUri: ["'self'"],
              formAction: ["'self'"],
              objectSrc: ["'none'"],
            },
          }
        : false,
    crossOriginEmbedderPolicy: false,
  });

  const webIndex = join(config.webDistDir, 'index.html');
  const serveWeb = config.nodeEnv !== 'development' && existsSync(webIndex);
  if (serveWeb) {
    await app.register(fastifyStatic, {
      root: config.webDistDir,
      prefix: '/',
    });
  }

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send(publicErrorBody(error));
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'Проверьте входные данные', details: error.issues },
      });
    }
    const code = (error as { code?: string }).code ?? '';
    if (code.startsWith('SQLITE_CONSTRAINT')) {
      return reply.status(409).send({
        error: { code: 'DATA_CONFLICT', message: 'Операция конфликтует с существующими данными' },
      });
    }
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode === 413) {
      return reply.status(413).send({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Слишком большой запрос' } });
    }
    request.log.error({ err: error }, 'unhandled request error');
    return reply.status(500).send({
      error: { code: 'INTERNAL_ERROR', message: 'Внутренняя ошибка. Попробуйте ещё раз или сообщите администратору.' },
    });
  });

  app.setNotFoundHandler((request, reply) => {
    if (request.method === 'GET' && !request.url.startsWith('/api') && serveWeb) {
      return reply.type('text/html').sendFile('index.html');
    }
    return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Ресурс не найден' } });
  });

  registerCatalogRoutes(app, ctx);
  registerAuthRoutes(app, ctx);
  registerTelegramRoutes(app, ctx);

  await app.register(async (protectedApp) => {
    protectedApp.addHook('preHandler', makeAuthPreHandler(db, {
      sessionSecret: config.sessionSecret,
      telegramBotToken: config.telegramBotToken,
    }));
    registerMeRoutes(protectedApp, ctx);
    registerOnboardingRoutes(protectedApp, ctx);
    registerGoalRoutes(protectedApp, ctx);
    registerMeasurementRoutes(protectedApp, ctx);
    registerTaskRoutes(protectedApp, ctx);
    registerProgramRoutes(protectedApp, ctx);
    registerRecommendationRoutes(protectedApp, ctx);
    registerChallengeRoutes(protectedApp, ctx);
    registerInsightRoutes(protectedApp, ctx);
    registerNotificationRoutes(protectedApp, ctx);
    registerAiRoutes(protectedApp, ctx);
  });

  let stopScheduler: (() => void) | null = null;
  if (config.schedulerEnabled && !options.skipScheduler) {
    stopScheduler = startScheduler(db, config, (error) => app.log.error({ err: error }, 'scheduler tick failed'));
  }
  app.addHook('onClose', async () => {
    stopScheduler?.();
    db.close();
  });

  app.log.info(
    {
      version: config.version,
      nodeEnv: config.nodeEnv,
      database: config.databasePath === ':memory:' ? 'memory' : 'sqlite',
      catalog: catalogCounts(db),
      serveWeb,
      aiConfigured: config.aiConfigured,
      telegramAuthConfigured: Boolean(config.telegramBotToken),
    },
    'human-development-2 ready',
  );
  return app;
}
