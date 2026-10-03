import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { streamObject } from 'ai';
import type { z } from 'zod';
import type { ProviderId, Settings } from '../types';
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
    throw new Error(`No API key configured for ${provider}`);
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

  for await (const part of fullStream) {
    if (part.type === 'object') {
      onPartialResult?.(part.object as Partial<T>);
    } else if (part.type === 'error') {
      throw part.error instanceof Error ? part.error : new Error(String(part.error));
    }
  }

  // Resolves only with a schema-valid object, so a stream cut short never passes as complete.
  return (await object) as T;
}
