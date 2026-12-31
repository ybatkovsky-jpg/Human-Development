import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const dir = mkdtempSync(join(tmpdir(), 'human2-e2e-'));
const port = Number(process.env.PORT ?? 4173);
const config = loadConfig({
  nodeEnv: 'test',
  port,
  host: '127.0.0.1',
  databasePath: join(dir, 'e2e.db'),
  appUrl: process.env.APP_URL ?? `http://127.0.0.1:${port}`,
  allowDevAuth: true,
  rateLimitDisabled: true,
  schedulerEnabled: false,
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? 'e2e-telegram-bot-token',
  telegramBotUsername: process.env.TELEGRAM_BOT_USERNAME ?? 'human2_e2e_bot',
  telegramWebhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET ?? 'e2e-webhook-secret',
  aiProvider: 'none',
  aiConfigured: false,
  aiBaseUrl: '',
  aiModel: '',
  aiApiKey: '',
  sessionSecret: 'e2e-test-secret-for-human-development-2-000000000000000000',
});
const app = await buildApp(config, { skipScheduler: true });

process.on('SIGTERM', async () => {
  await app.close();
  process.exit(0);
});
process.on('SIGINT', async () => {
  await app.close();
  process.exit(0);
});

await app.listen({ host: config.host, port: config.port });
app.log.info({ url: `http://${config.host}:${config.port}`, database: config.databasePath }, 'test server ready');
