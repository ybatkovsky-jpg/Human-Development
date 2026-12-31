import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { signSessionToken, verifyTelegramInitData } from '../auth.js';
import type { AppContext } from '../context.js';
import { badRequest, notFound, unavailable } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import { acceptPrivacy, toAuthUser, upsertDevUser, upsertTelegramUser } from '../services/users.js';

const telegramSchema = z.object({
  initData: z.string().min(1).max(8192),
  acceptPrivacy: z.boolean(),
});

const devSchema = z.object({
  devKey: z.string().min(12).max(256),
  displayName: z.string().trim().min(1).max(80).optional(),
  acceptPrivacy: z.boolean(),
});

export function registerAuthRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post('/api/auth/telegram', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (request, reply) => {
    const parsed = telegramSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Некорректный запрос авторизации', 'VALIDATION_ERROR', parsed.error.issues);
    if (!ctx.config.telegramBotToken) {
      throw unavailable('Telegram-авторизация не настроена в этом окружении', 'TELEGRAM_NOT_CONFIGURED');
    }
    if (!parsed.data.acceptPrivacy) {
      throw badRequest('Нужно принять условия обработки данных', 'PRIVACY_CONSENT_REQUIRED');
    }
    const verified = verifyTelegramInitData(parsed.data.initData, ctx.config.telegramBotToken);
    const result = upsertTelegramUser(ctx.db, verified.user);
    acceptPrivacy(ctx.db, result.user.id, 'telegram');
    const token = await signSessionToken(result.user.id, ctx.config.sessionSecret, {
      sessionVersion: result.user.session_version,
      telegramUserId: result.user.telegram_user_id,
    });
    const authUser = toAuthUser(result.user, result.profile);
    writeAudit(ctx.db, result.user.id, 'auth.telegram', 'user', result.user.id, { newUser: result.isNew });
    return reply.send({
      token,
      user: {
        id: authUser.id,
        displayName: authUser.displayName,
        isDev: false,
        telegramLinked: true,
      },
      onboardingRequired: !result.profile.onboarding_completed_at,
    });
  });

  app.post('/api/auth/dev', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (request, reply) => {
    if (!ctx.config.allowDevAuth) throw notFound('Локальный вход отключён', 'DEV_AUTH_DISABLED');
    const parsed = devSchema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Некорректные данные локального входа', 'VALIDATION_ERROR', parsed.error.issues);
    if (!parsed.data.acceptPrivacy) {
      throw badRequest('Нужно принять условия обработки данных', 'PRIVACY_CONSENT_REQUIRED');
    }
    const result = upsertDevUser(ctx.db, parsed.data.devKey, parsed.data.displayName);
    acceptPrivacy(ctx.db, result.user.id, 'dev');
    const token = await signSessionToken(result.user.id, ctx.config.sessionSecret, {
      sessionVersion: result.user.session_version,
      telegramUserId: null,
    });
    const authUser = toAuthUser(result.user, result.profile);
    writeAudit(ctx.db, result.user.id, 'auth.dev', 'user', result.user.id, { newUser: result.isNew });
    return reply.send({
      token,
      user: {
        id: authUser.id,
        displayName: authUser.displayName,
        isDev: true,
        telegramLinked: false,
      },
      onboardingRequired: !result.profile.onboarding_completed_at,
    });
  });
}
