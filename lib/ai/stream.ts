import { streamObject } from 'ai';
import type { z } from 'zod';
import type { Settings } from '../types';
import { buildThinkingOptions, getModel } from './providers';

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
