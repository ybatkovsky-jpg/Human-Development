import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { badRequest, notFound } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import {
  acceptRecommendation,
  dismissRecommendation,
  listRecommendations,
  mapRecommendation,
} from '../services/adaptation.js';

export function registerRecommendationRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/recommendations', async (request) => {
    const auth = request.authUser!;
    const query = z.object({ status: z.enum(['pending', 'accepted', 'dismissed', 'expired']).optional() }).safeParse(request.query);
    if (!query.success) throw badRequest('Некорректный фильтр рекомендаций', 'VALIDATION_ERROR');
    return { recommendations: listRecommendations(ctx.db, auth.id, query.data.status).map(mapRecommendation) };
  });

  app.post('/api/recommendations/:id/accept', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const result = acceptRecommendation(ctx.db, auth.id, params.id);
    writeAudit(ctx.db, auth.id, 'recommendation.accept', 'recommendation', params.id, {
      programVersionId: result.programVersionId ?? null,
    });
    return { ...result, ok: true };
  });

  app.post('/api/recommendations/:id/dismiss', async (request) => {
    const auth = request.authUser!;
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    const recommendation = dismissRecommendation(ctx.db, auth.id, params.id);
    writeAudit(ctx.db, auth.id, 'recommendation.dismiss', 'recommendation', params.id);
    return { recommendation, ok: true };
  });
}
