export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, code = 'BAD_REQUEST', details?: unknown): ApiError {
  return new ApiError(400, code, message, details);
}

export function unauthorized(message = 'Требуется авторизация', code = 'UNAUTHORIZED'): ApiError {
  return new ApiError(401, code, message);
}

export function forbidden(message = 'Доступ запрещён', code = 'FORBIDDEN'): ApiError {
  return new ApiError(403, code, message);
}

export function notFound(message = 'Ресурс не найден', code = 'NOT_FOUND'): ApiError {
  return new ApiError(404, code, message);
}

export function conflict(message: string, code = 'CONFLICT'): ApiError {
  return new ApiError(409, code, message);
}

export function tooMany(message = 'Слишком много запросов', code = 'RATE_LIMITED'): ApiError {
  return new ApiError(429, code, message);
}

export function unavailable(message: string, code = 'UNAVAILABLE'): ApiError {
  return new ApiError(503, code, message);
}
