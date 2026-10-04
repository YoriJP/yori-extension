import { APICallError, NoObjectGeneratedError, RetryError } from 'ai';

const MESSAGES = {
  invalidKey: 'Your API key was rejected. Check it in Yori settings.',
  noCredits: 'Your provider account is out of credits. Check your plan with the provider.',
  rateLimited: 'Rate limit or quota reached. Wait a moment, or check your plan with the provider.',
  modelNotFound: 'This model is not available for your key. Pick another model in Yori settings.',
  providerDown: 'The AI provider is having problems. Try again in a moment.',
  offline: 'Could not reach the AI provider. Check your internet connection.',
  badResponse: 'The model returned an unexpected answer. Try again, or pick another model.',
};

/** Turns a provider or SDK failure into a short message a user can act on. */
export function describeAiError(err: unknown): string {
  const error = RetryError.isInstance(err) ? err.lastError : err;

  if (APICallError.isInstance(error)) {
    const { statusCode } = error;
    if (statusCode === undefined) return MESSAGES.offline;
    // 403 also means region, project, or policy limits, so only call the key wrong when it says so.
    if (statusCode === 401 || mentionsInvalidKey(error)) {
      return MESSAGES.invalidKey;
    }
    if (statusCode === 402) return MESSAGES.noCredits;
    if (statusCode === 429) return MESSAGES.rateLimited;
    if (statusCode === 404) return MESSAGES.modelNotFound;
    if (statusCode >= 500) return MESSAGES.providerDown;
    return error.message;
  }

  if (NoObjectGeneratedError.isInstance(error)) return MESSAGES.badResponse;
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return MESSAGES.offline;
  return error instanceof Error ? error.message : String(error);
}

// Google answers an invalid key with 400 instead of 401.
function mentionsInvalidKey(error: APICallError): boolean {
  return /API_KEY_INVALID|API key not valid|invalid api key|incorrect api key/i.test(
    `${error.message} ${error.responseBody ?? ''}`,
  );
}
