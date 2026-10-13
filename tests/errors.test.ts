import { describe, expect, it } from 'bun:test';
import { APICallError, RetryError } from 'ai';
import { describeAiError } from '../lib/ai/errors';

function apiError(
  statusCode: number | undefined,
  message = 'Request failed',
  responseBody?: string,
) {
  return new APICallError({
    message,
    url: 'https://example.com',
    requestBodyValues: {},
    statusCode,
    responseBody,
  });
}

describe('describeAiError', () => {
  it('explains rejected keys', () => {
    expect(describeAiError(apiError(401)).message).toContain('API key was rejected');
    expect(
      describeAiError(apiError(400, 'API key not valid. Please pass a valid API key.')).message,
    ).toContain('API key was rejected');
  });

  it('explains quota, credits, missing models, and outages', () => {
    expect(describeAiError(apiError(429)).message).toContain('Rate limit');
    expect(describeAiError(apiError(402)).message).toContain('out of credits');
    expect(describeAiError(apiError(404)).message).toContain('model is not available');
    expect(describeAiError(apiError(503)).message).toContain('having problems');
  });

  it('explains network failures', () => {
    expect(describeAiError(apiError(undefined, 'Cannot connect to API')).message).toContain(
      'Could not reach',
    );
    expect(describeAiError(new TypeError('Failed to fetch')).message).toContain('Could not reach');
  });

  it('looks through retries to the last error', () => {
    const error = new RetryError({
      message: 'Failed after 3 attempts',
      reason: 'maxRetriesExceeded',
      errors: [apiError(429)],
    });
    expect(describeAiError(error).message).toContain('Rate limit');
  });

  it('does not blame the key for every 403', () => {
    expect(describeAiError(apiError(403, 'Country not supported')).message).toBe(
      'Country not supported',
    );
    expect(describeAiError(apiError(403, 'Incorrect API key provided')).message).toContain(
      'API key was rejected',
    );
  });

  it('keeps other messages as they are', () => {
    expect(describeAiError(apiError(400, 'Prompt too long')).message).toBe('Prompt too long');
    expect(describeAiError(new Error('Something else')).message).toBe('Something else');
  });
});
