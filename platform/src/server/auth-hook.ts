import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseBearer, verifySessionToken, verifyTelegramInitData } from './auth.js';
import { ApiError, unauthorized } from './errors.js';
import { getUserProfile, type AuthUser } from './services/users.js';
import type { Db } from './db/client.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: AuthUser | null;
  }
}

export function makeAuthPreHandler(
  db: Db,
  options: { sessionSecret: string; telegramBotToken?: string },
) {
  return async function authPreHandler(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const token = parseBearer(request.headers.authorization);
    if (!token) throw unauthorized();
    const claims = await verifySessionToken(token, options.sessionSecret);
    if (!claims) throw unauthorized('Сессия недействительна или истекла', 'INVALID_SESSION');
    const bundle = getUserProfile(db, claims.userId);
    if (!bundle) throw unauthorized('Пользователь не найден', 'USER_NOT_FOUND');
    if ((bundle.rawUser.session_version ?? 0) !== claims.sessionVersion) {
      throw unauthorized('Сессия завершена. Войдите снова.', 'SESSION_REVOKED');
    }
    // A Telegram-linked account is bound to its Telegram identity even if a
    // token somehow lacks the `tg` claim. The check is driven by the stored
    // account link, not only by token claims, so legacy/mismatched tokens
    // cannot bypass it. Telegram-issued tokens for non-linked accounts are
    // inconsistent and rejected as well.
    const linkedTelegramId = bundle.rawUser.telegram_user_id;
    if (linkedTelegramId !== null) {
      if (claims.telegramUserId !== null && claims.telegramUserId !== linkedTelegramId) {
        throw unauthorized('Сессия принадлежит другому пользователю Telegram', 'TELEGRAM_IDENTITY_MISMATCH');
      }
      const header = request.headers['x-telegram-init-data'];
      const initData = Array.isArray(header) ? header[0] : header;
      if (!initData) {
        throw unauthorized('Нужно подтверждение текущего пользователя Telegram', 'TELEGRAM_IDENTITY_REQUIRED');
      }
      if (!options.telegramBotToken) {
        throw unauthorized('Telegram-авторизация не настроена', 'TELEGRAM_NOT_CONFIGURED');
      }
      const verified = verifyTelegramInitData(initData, options.telegramBotToken, {
        maxAgeSeconds: 30 * 24 * 60 * 60,
      });
      if (verified.user.id !== linkedTelegramId) {
        throw unauthorized('Сессия принадлежит другому пользователю Telegram', 'TELEGRAM_IDENTITY_MISMATCH');
      }
    } else if (claims.telegramUserId !== null) {
      throw unauthorized('Сессия принадлежит другому пользователю Telegram', 'TELEGRAM_IDENTITY_MISMATCH');
    }
    request.authUser = bundle.user;
  };
}

export function currentUser(request: FastifyRequest): AuthUser {
  if (!request.authUser) throw new ApiError(401, 'UNAUTHORIZED', 'Требуется авторизация');
  return request.authUser;
}
