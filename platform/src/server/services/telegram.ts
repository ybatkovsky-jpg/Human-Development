import type { AppConfig } from '../config.js';

export interface TelegramSendOptions {
  replyMarkup?: Record<string, unknown>;
  disableWebPagePreview?: boolean;
}

export class TelegramClient {
  constructor(private readonly config: AppConfig) {}

  get configured(): boolean {
    return Boolean(this.config.telegramBotToken);
  }

  get webAppUrl(): string | null {
    if (!this.config.appUrl || !this.config.appUrl.startsWith('https://')) return null;
    return this.config.appUrl.replace(/\/+$/, '');
  }

  webAppButton(label = 'Открыть HUMAN DEVELOPMENT'): Record<string, unknown> | null {
    const url = this.webAppUrl;
    if (!url) return null;
    return { inline_keyboard: [[{ text: label, web_app: { url } }]] };
  }

  directStartLink(startParam?: string): string | null {
    if (!this.config.telegramBotUsername) return null;
    const base = `https://t.me/${this.config.telegramBotUsername}`;
    if (!startParam) return base;
    return `${base}?startapp=${encodeURIComponent(startParam)}`;
  }

  async sendMessage(
    chatId: number,
    text: string,
    options: TelegramSendOptions = {},
  ): Promise<{ messageId: number }> {
    if (!this.config.telegramBotToken) {
      throw new Error('Telegram bot token is not configured');
    }
    const url = `${this.config.telegramApiBase}/bot${this.config.telegramBotToken}/sendMessage`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: options.disableWebPagePreview ?? true,
          ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; result?: { message_id?: number }; description?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.result?.message_id) {
        throw new Error(
          `Telegram API rejected the message${payload?.description ? `: ${String(payload.description).slice(0, 200)}` : ''}`,
        );
      }
      return { messageId: payload.result.message_id };
    } finally {
      clearTimeout(timer);
    }
  }
}
