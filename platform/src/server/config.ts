import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

export type AiProviderName = 'none' | 'ollama' | 'openai';

export interface AppConfig {
  nodeEnv: string;
  host: string;
  port: number;
  appUrl: string;
  sessionSecret: string;
  databasePath: string;
  migrationsDir: string;
  seedDir: string;
  webDistDir: string;
  allowDevAuth: boolean;
  telegramBotToken: string;
  telegramBotUsername: string;
  telegramWebhookSecret: string;
  telegramApiBase: string;
  aiProvider: AiProviderName;
  aiBaseUrl: string;
  aiModel: string;
  aiApiKey: string;
  aiConfigured: boolean;
  aiConfigError: string | null;
  rateLimitDisabled: boolean;
  corsOrigin: string;
  schedulerEnabled: boolean;
  schedulerIntervalMs: number;
  version: string;
}

function boolEnv(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

function intEnv(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function parseAiProvider(value: string | undefined): AiProviderName {
  if (value === 'ollama' || value === 'openai' || value === 'none') return value;
  return 'none';
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';
  const envSessionSecret = process.env.SESSION_SECRET;
  let sessionSecret = overrides.sessionSecret ?? envSessionSecret;
  if (!sessionSecret) {
    if (isProduction) {
      throw new Error('SESSION_SECRET is required in production');
    }
    sessionSecret = randomBytes(32).toString('hex');
  }
  if (isProduction && (sessionSecret.includes('change-me') || sessionSecret.length < 32)) {
    throw new Error('SESSION_SECRET must be a unique value of at least 32 characters in production');
  }

  const rawProvider = parseAiProvider(overrides.aiProvider ?? process.env.AI_PROVIDER);
  const baseDefault = rawProvider === 'ollama' ? 'http://127.0.0.1:11434' : rawProvider === 'openai' ? 'https://api.openai.com/v1' : '';
  const aiBaseUrl = trimTrailingSlash(overrides.aiBaseUrl ?? process.env.AI_BASE_URL ?? baseDefault);
  const aiModel = overrides.aiModel ?? process.env.AI_MODEL ?? '';
  const aiApiKey = overrides.aiApiKey ?? process.env.AI_API_KEY ?? '';
  let aiConfigError: string | null = null;
  if (rawProvider !== 'none') {
    if (!aiBaseUrl) aiConfigError = 'AI_BASE_URL is not configured';
    else if (!aiModel) aiConfigError = 'AI_MODEL is not configured';
    else if (rawProvider === 'openai' && !aiApiKey) aiConfigError = 'AI_API_KEY is required for the OpenAI-compatible provider';
  }
  const aiConfigured = rawProvider !== 'none' && aiConfigError === null;

  const port = overrides.port ?? intEnv(process.env.PORT, 3001);
  const host = overrides.host ?? process.env.HOST ?? '127.0.0.1';
  const appUrl = overrides.appUrl ?? process.env.APP_URL ?? 'http://localhost:5173';
  const databasePath =
    overrides.databasePath ?? process.env.DATABASE_PATH ?? resolve(process.cwd(), 'data', 'human2.db');
  const resolvedDatabasePath = databasePath === ':memory:' ? databasePath : resolve(databasePath);

  return {
    nodeEnv,
    host,
    port,
    appUrl,
    sessionSecret,
    databasePath: resolvedDatabasePath,
    migrationsDir: overrides.migrationsDir ?? resolve(process.env.MIGRATIONS_DIR ?? 'migrations'),
    seedDir: overrides.seedDir ?? resolve(process.env.SEED_DIR ?? 'data'),
    webDistDir: overrides.webDistDir ?? resolve(process.env.WEB_DIST_DIR ?? 'dist/web'),
    allowDevAuth: isProduction ? false : (overrides.allowDevAuth ?? boolEnv(process.env.ALLOW_DEV_AUTH, true)),
    telegramBotToken: overrides.telegramBotToken ?? process.env.TELEGRAM_BOT_TOKEN ?? '',
    telegramBotUsername: overrides.telegramBotUsername ?? process.env.TELEGRAM_BOT_USERNAME ?? '',
    telegramWebhookSecret: overrides.telegramWebhookSecret ?? process.env.TELEGRAM_WEBHOOK_SECRET ?? '',
    telegramApiBase: trimTrailingSlash(
      overrides.telegramApiBase ?? process.env.TELEGRAM_API_BASE ?? 'https://api.telegram.org',
    ),
    aiProvider: rawProvider,
    aiBaseUrl,
    aiModel,
    aiApiKey,
    aiConfigured,
    aiConfigError,
    rateLimitDisabled: overrides.rateLimitDisabled ?? (nodeEnv === 'test' || boolEnv(process.env.RATE_LIMIT_DISABLED, false)),
    corsOrigin: overrides.corsOrigin ?? process.env.CORS_ORIGIN ?? appUrl,
    schedulerEnabled: overrides.schedulerEnabled ?? (nodeEnv === 'test' ? false : boolEnv(process.env.SCHEDULER_ENABLED, true)),
    schedulerIntervalMs: overrides.schedulerIntervalMs ?? intEnv(process.env.SCHEDULER_INTERVAL_MS, 600_000),
    version: overrides.version ?? process.env.APP_VERSION ?? '0.1.0',
  };
}
