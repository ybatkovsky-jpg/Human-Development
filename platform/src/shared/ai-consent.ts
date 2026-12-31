import { AI_CONSENT_VERSION } from './legal.js';

export interface AiConsentSelection {
  allowed: boolean;
  recipient: string | null | undefined;
  version: string | null | undefined;
}

export interface AiRecipientStatus {
  configured: boolean;
  recipientKey: string | null | undefined;
}

/**
 * A stored draft consent is valid only for the exact recipient key and legal
 * version the user actually saw. If the provider, endpoint or model changed,
 * the old boolean must not be carried over to the new recipient.
 */
export function aiConsentIsCurrent(
  selection: AiConsentSelection,
  status: AiRecipientStatus | null | undefined,
): boolean {
  return Boolean(
    selection.allowed
    && status?.configured
    && status.recipientKey
    && selection.recipient === status.recipientKey
    && selection.version === AI_CONSENT_VERSION,
  );
}
