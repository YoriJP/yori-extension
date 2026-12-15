import { describe, expect, it, spyOn } from 'bun:test';
import { APICallError, RetryError } from 'ai';
import { describeAiError } from '../lib/ai/errors';
import { summarySchema } from '../lib/ai/schemas';
import { streamStructured } from '../lib/ai/stream';
import { defaultSettings } from '../lib/types';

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

describe('streamStructured', () => {
  async function failWith(error: Record<string, unknown>) {
    const event = { type: 'error', sequence_number: 2, error: { param: null, ...error } };
    const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation(
      (async () =>
        new Response(`data: ${JSON.stringify(event)}\n\n`, {
          headers: { 'content-type': 'text/event-stream' },
        })) as never,
    );
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {});
    try {
      await streamStructured({
        settings: {
          ...defaultSettings,
          provider: 'openai',
          model: 'gpt-test',
          apiKeys: { openai: 'key' },
        },
        schema: summarySchema,
        system: 'Summarize.',
        prompt: 'Text',
      });
      return null;
    } catch (err) {
      return describeAiError(err).message;
    } finally {
      fetchSpy.mockRestore();
      consoleSpy.mockRestore();
    }
  }

  it('explains failures OpenAI reports inside the stream', async () => {
    expect(
      await failWith({
        type: 'insufficient_quota',
        code: 'credit_balance_exhausted',
        message: 'You have no credits remaining.',
      }),
    ).toContain('out of credits');
    expect(
      await failWith({ type: 'server_error', code: 'server_error', message: 'Model overloaded' }),
    ).toBe('Model overloaded');
  });
});
