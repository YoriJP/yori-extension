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
    expect(describeAiError(apiError(401))).toContain('API key was rejected');
    expect(
      describeAiError(apiError(400, 'API key not valid. Please pass a valid API key.')),
    ).toContain('API key was rejected');
  });

  it('explains quota, credits, missing models, and outages', () => {
    expect(describeAiError(apiError(429))).toContain('Rate limit');
    expect(describeAiError(apiError(402))).toContain('out of credits');
    expect(describeAiError(apiError(404))).toContain('model is not available');
    expect(describeAiError(apiError(503))).toContain('having problems');
  });

  it('explains network failures', () => {
    expect(describeAiError(apiError(undefined, 'Cannot connect to API'))).toContain(
      'Could not reach',
    );
    expect(describeAiError(new TypeError('Failed to fetch'))).toContain('Could not reach');
  });

  it('looks through retries to the last error', () => {
    const error = new RetryError({
      message: 'Failed after 3 attempts',
      reason: 'maxRetriesExceeded',
      errors: [apiError(429)],
    });
    expect(describeAiError(error)).toContain('Rate limit');
  });

  it('keeps other messages as they are', () => {
    expect(describeAiError(apiError(400, 'Prompt too long'))).toBe('Prompt too long');
    expect(describeAiError(new Error('Something else'))).toBe('Something else');
  });
});
