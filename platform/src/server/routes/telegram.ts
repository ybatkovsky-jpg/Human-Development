import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context.js';
import { ApiError, unauthorized } from '../errors.js';
import { TelegramClient } from '../services/telegram.js';
import { processTelegramUpdate } from '../services/telegram-bot.js';

export function registerTelegramRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post('/api/telegram/webhook', async (request, reply) => {
    if (!ctx.config.telegramBotToken) {
      throw new ApiError(503, 'TELEGRAM_NOT_CONFIGURED', 'Telegram-бот не настроен в этом окружении');
    }
    if (!ctx.config.telegramWebhookSecret) {
      throw new ApiError(503, 'TELEGRAM_WEBHOOK_SECRET_MISSING', 'Секрет webhook Telegram не настроен');
    }
    const supplied = request.headers['x-telegram-bot-api-secret-token'];
    if (typeof supplied !== 'string' || supplied !== ctx.config.telegramWebhookSecret) {
      throw unauthorized('Неверный секрет webhook', 'INVALID_WEBHOOK_SECRET');
    }
    const body = request.body as { update_id?: number } | undefined;
    if (!body || typeof body.update_id !== 'number') {
      throw new ApiError(400, 'INVALID_TELEGRAM_UPDATE', 'Некорректное обновление Telegram');
    }
    const client = new TelegramClient(ctx.config);
    const result = await processTelegramUpdate(ctx.db, ctx.config, client, body as never);
    return reply.send({ ok: true, result });
  });
}
