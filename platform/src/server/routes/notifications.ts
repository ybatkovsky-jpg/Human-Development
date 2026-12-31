import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { notFound } from '../errors.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications.js';

export function registerNotificationRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/notifications', async (request) => {
    const auth = request.authUser!;
    const query = z.object({ limit: z.coerce.number().int().min(1).max(300).default(100) }).safeParse(request.query);
    const result = listNotifications(ctx.db, auth.id, query.success ? query.data.limit : 100);
    return result;
  });

  app.post('/api/notifications/:id/read', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const notification = markNotificationRead(ctx.db, auth.id, params.id);
    if (!notification) throw notFound('Уведомление не найдено');
    return { notification };
  });

  app.post('/api/notifications/read-all', async (request) => {
    const auth = request.authUser!;
    const changed = markAllNotificationsRead(ctx.db, auth.id);
    return { changed };
  });
}
