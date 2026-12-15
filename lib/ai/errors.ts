import { APICallError, NoObjectGeneratedError, RetryError } from 'ai';
import { LocalizedError, type MessageKey } from '../i18n';

/** An error as it crosses to the page: Yori's own messages carry a key so the page can translate them. */
export interface AiErrorMessage {
  message: string;
  messageKey?: MessageKey;
}

function localized(messageKey: MessageKey): AiErrorMessage {
  return { message: new LocalizedError(messageKey).message, messageKey };
}

/** OpenAI reports some failures, like an empty balance, inside the stream as a plain object. */
export function toStreamError(value: unknown): Error {
  if (value instanceof Error) return value;
  const { type, message } =
    (value as { error?: { type?: string; message?: string } } | null)?.error ?? {};
  if (type === 'insufficient_quota') return new LocalizedError('error.noCredits');
  return new Error(message ?? String(value));
}

/** Turns a provider or SDK failure into a short message a user can act on. */
export function describeAiError(err: unknown): AiErrorMessage {
  const error = RetryError.isInstance(err) ? err.lastError : err;

  if (error instanceof LocalizedError) return localized(error.messageKey);

  if (APICallError.isInstance(error)) {
    const { statusCode } = error;
    if (statusCode === undefined) return localized('error.offline');
    // 403 also means region, project, or policy limits, so only call the key wrong when it says so.
    if (statusCode === 401 || mentionsInvalidKey(error)) {
      return localized('error.invalidKey');
    }
    if (statusCode === 402) return localized('error.noCredits');
    if (statusCode === 429) return localized('error.rateLimited');
    if (statusCode === 404) return localized('error.modelNotFound');
    if (statusCode >= 500) return localized('error.providerDown');
    return { message: error.message };
  }

  if (NoObjectGeneratedError.isInstance(error)) return localized('error.badResponse');
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return localized('error.offline');
  }
  return { message: error instanceof Error ? error.message : String(error) };
}

// Google answers an invalid key with 400 instead of 401.
function mentionsInvalidKey(error: APICallError): boolean {
  return /API_KEY_INVALID|API key not valid|invalid api key|incorrect api key/i.test(
    `${error.message} ${error.responseBody ?? ''}`,
  );
}
