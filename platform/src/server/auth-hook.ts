import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseBearer, verifySessionToken } from './auth.js';
import { ApiError, unauthorized } from './errors.js';
import { getUserProfile, type AuthUser } from './services/users.js';
import type { Db } from './db/client.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: AuthUser | null;
  }
}

export function makeAuthPreHandler(db: Db, sessionSecret: string) {
  return async function authPreHandler(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const token = parseBearer(request.headers.authorization);
    if (!token) throw unauthorized();
    const userId = await verifySessionToken(token, sessionSecret);
    if (!userId) throw unauthorized('Сессия недействительна или истекла', 'INVALID_SESSION');
    const bundle = getUserProfile(db, userId);
    if (!bundle) throw unauthorized('Пользователь не найден', 'USER_NOT_FOUND');
    request.authUser = bundle.user;
  };
}

export function currentUser(request: FastifyRequest): AuthUser {
  if (!request.authUser) throw new ApiError(401, 'UNAUTHORIZED', 'Требуется авторизация');
  return request.authUser;
}
