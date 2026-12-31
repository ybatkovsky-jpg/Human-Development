import { createHash } from 'node:crypto';
import type { AppConfig } from '../config.js';

export interface AiRecipientInfo {
  provider: string;
  model: string | null;
  endpointHost: string | null;
  processingLocation: 'local' | 'external' | null;
}

export function aiProcessingLocation(config: AppConfig): 'local' | 'external' | null {
  if (!config.aiConfigured) return null;
  try {
    const host = new URL(config.aiBaseUrl).hostname;
    return ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host) ? 'local' : 'external';
  } catch {
    return 'external';
  }
}

export function aiRecipientInfo(config: AppConfig): AiRecipientInfo {
  let endpointHost: string | null = null;
  if (config.aiBaseUrl) {
    try {
      endpointHost = new URL(config.aiBaseUrl).host;
    } catch {
      endpointHost = null;
    }
  }
  return {
    provider: config.aiProvider,
    model: config.aiConfigured ? config.aiModel : null,
    endpointHost,
    processingLocation: aiProcessingLocation(config),
  };
}

export function aiRecipientKey(config: AppConfig): string {
  return createHash('sha256')
    .update(JSON.stringify({
      provider: config.aiProvider,
      baseUrl: config.aiBaseUrl,
      model: config.aiModel,
    }))
    .digest('hex');
}
