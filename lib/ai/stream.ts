import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText, streamObject } from 'ai';
import type { z } from 'zod';
import { LocalizedError } from '../i18n';
import type { ProviderId, Settings } from '../types';
import { toStreamError } from './errors';
import { buildThinkingOptions } from './providers';

export function getModel(
  providerId: ProviderId,
  apiKey: string,
  modelName: string,
  baseUrl?: string,
) {
  switch (providerId) {
    case 'google':
      return createGoogleGenerativeAI({ apiKey })(modelName);
    case 'openai':
      return createOpenAI({ apiKey })(modelName);
    case 'openrouter':
      return createOpenAI({ apiKey, baseURL: 'https://openrouter.ai/api/v1' })(modelName);
    default:
      if (!baseUrl) {
        throw new Error(`No base URL configured for provider: ${providerId}`);
      }
      return createOpenAI({ apiKey, baseURL: baseUrl })(modelName);
  }
}

export interface StreamStructuredOptions<T> {
  settings: Settings;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  signal?: AbortSignal;
  onPartialResult?: (partial: Partial<T>) => void;
}

export async function streamStructured<T>(options: StreamStructuredOptions<T>): Promise<T> {
  const { settings, schema, system, prompt, signal, onPartialResult } = options;
  const { provider, model, apiKeys, baseUrl, thinkingLevel } = settings;

  const apiKey = apiKeys[provider];
  if (!apiKey) {
    throw new LocalizedError('error.setupIncomplete');
  }

  const thinkingOptions = buildThinkingOptions(model, thinkingLevel);
  const { fullStream, object } = streamObject({
    model: getModel(provider, apiKey, model, baseUrl),
    schema,
    system,
    prompt,
    abortSignal: signal,
    ...(thinkingOptions && { providerOptions: thinkingOptions }),
  } as Parameters<typeof streamObject>[0]);

  // When the stream fails, the loop below reports it; `object` rejects too, with nobody awaiting it.
  object.catch(() => {});

  for await (const part of fullStream) {
    if (part.type === 'object') {
      onPartialResult?.(part.object as Partial<T>);
    } else if (part.type === 'error') {
      throw toStreamError(part.error);
    }
  }

  // Resolves only with a schema-valid object, so a stream cut short never passes as complete.
  return (await object) as T;
}

export interface CheckConnectionOptions {
  provider: ProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

/** Sends a tiny request so a wrong key or model fails during setup, not on the first translation. */
export async function checkConnection(
  options: CheckConnectionOptions & { signal?: AbortSignal },
): Promise<void> {
  const { provider, model, apiKey, baseUrl, signal } = options;
  await generateText({
    model: getModel(provider, apiKey, model, baseUrl),
    prompt: 'Reply with OK.',
    abortSignal: signal,
    maxRetries: 0,
  });
}
