import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context.js';
import { all } from '../db/client.js';
import { badRequest, tooMany } from '../errors.js';
import { writeAudit } from '../services/audit.js';
import { AiService, aiHistory } from '../services/ai.js';
import { getExercise } from '../services/catalog.js';

const kindSchema = z.enum(['chat', 'progress_analysis', 'exercise_explanation', 'program_advice', 'report']);

export function registerAiRoutes(app: FastifyInstance, ctx: AppContext): void {
  const service = new AiService(ctx.db, ctx.config);

  app.get('/api/ai/status', async (request) => {
    const auth = request.authUser!;
    return service.status(auth.id);
  });

  app.post('/api/ai/check', async (request) => {
    const auth = request.authUser!;
    await service.checkConnection();
    writeAudit(ctx.db, auth.id, 'ai.connection_check', 'ai_status', auth.id, {
      state: service.status(auth.id).connection.state,
    });
    return service.status(auth.id);
  });

  app.post(
    '/api/ai/chat',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const auth = request.authUser!;
      const parsed = z
        .object({
          kind: kindSchema.default('chat'),
          message: z.string().trim().min(1).max(4000),
          history: z
            .array(
              z.object({
                role: z.enum(['user', 'assistant']),
                content: z.string().max(2000),
              }),
            )
            .max(10)
            .optional(),
          context: z
            .object({
              exerciseId: z.string().min(1).max(40).optional(),
              period: z.enum(['week', 'month', 'quarter', 'year']).optional(),
            })
            .optional(),
        })
        .safeParse(request.body);
      if (!parsed.success) throw badRequest('Проверьте сообщение AI', 'VALIDATION_ERROR', parsed.error.issues);
      if (parsed.data.kind === 'exercise_explanation') {
        if (!parsed.data.context?.exerciseId) throw badRequest('Укажите упражнение для объяснения', 'EXERCISE_CONTEXT_REQUIRED');
        if (!getExercise(ctx.db, parsed.data.context.exerciseId)) throw badRequest('Упражнение не найдено', 'UNKNOWN_EXERCISE');
      }
      const recentCount =
        all<{ count: number }>(
          ctx.db,
          "SELECT COUNT(*) AS count FROM ai_interactions WHERE user_id = ? AND created_at >= ? AND status = 'ok'",
          [auth.id, new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()],
        )[0]?.count ?? 0;
      if (recentCount >= 50) throw tooMany('Достигнут суточный лимит AI-запросов (50). Попробуйте позже.', 'AI_DAILY_LIMIT');
      const result = await service.chat({
        userId: auth.id,
        kind: parsed.data.kind,
        message: parsed.data.message,
        history: parsed.data.history,
        context: parsed.data.context,
      });
      writeAudit(ctx.db, auth.id, 'ai.chat', 'ai_interaction', result.aiInteractionId, { kind: parsed.data.kind });
      return reply.send(result);
    },
  );

  app.get('/api/ai/history', async (request) => {
    const auth = request.authUser!;
    const query = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) }).safeParse(request.query);
    return {
      interactions: aiHistory(ctx.db, auth.id, query.success ? query.data.limit : 20).map((row) => ({
        id: row.id,
        provider: row.provider,
        model: row.model,
        kind: row.kind,
        promptExcerpt: row.prompt_excerpt,
        responseExcerpt: row.response_excerpt,
        durationMs: row.duration_ms,
        status: row.status,
        error: row.error,
        createdAt: row.created_at,
      })),
    };
  });
}
