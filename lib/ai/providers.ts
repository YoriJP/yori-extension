import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { storage } from '@wxt-dev/storage';
import type { Provider } from '../types';
import cachedModels from './cached-models.json';

export function createGoogleProvider(apiKey: string) {
  return createGoogleGenerativeAI({ apiKey });
}

export function createOpenAIProvider(apiKey: string) {
  return createOpenAI({ apiKey });
}

export function getModel(provider: Provider, apiKey: string, modelName: string) {
  if (provider === 'google') {
    return createGoogleProvider(apiKey)(modelName);
  }
  return createOpenAIProvider(apiKey)(modelName);
}

export const providerInfo: Record<
  Provider,
  { name: string; keyUrl: string; keyPlaceholder: string }
> = {
  google: {
    name: 'Google AI',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIza...',
  },
  openai: {
    name: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyPlaceholder: 'sk-...',
  },
};

export const defaultModels: Record<Provider, string> = {
  google: 'gemini-2.0-flash',
  openai: 'gpt-4o-mini',
};

const MODEL_CACHE_KEY = 'local:model_cache';

const EXCLUDED_MODEL_PATTERNS = [
  'embedding',
  'tts',
  'whisper',
  'dall-e',
  'realtime',
  'audio',
  'live-',
  'codex',
];

interface ModelData {
  id: string;
  name: string;
  modalities?: { input?: string[]; output?: string[] };
  reasoning?: boolean;
}

interface ProviderData {
  models: Record<string, ModelData>;
}

type ModelsAPIResponse = Record<string, ProviderData>;

export interface ParsedModel {
  id: string;
  name: string;
  reasoning?: boolean;
}

export type ModelCache = Record<string, ParsedModel[]>;

function parseModelsData(data: ModelsAPIResponse): ModelCache {
  const modelsByProvider: ModelCache = {
    google: [],
    openai: [],
  };

  const parseModels = (providerKey: string, targetKey: string) => {
    const providerData = data[providerKey];
    if (!providerData?.models) return;

    for (const [modelId, modelInfo] of Object.entries(providerData.models)) {
      if (EXCLUDED_MODEL_PATTERNS.some((p) => modelId.toLowerCase().includes(p))) continue;

      const hasTextInput = modelInfo.modalities?.input?.includes('text');
      const hasTextOutput = modelInfo.modalities?.output?.includes('text');
      if (!hasTextInput || !hasTextOutput) continue;

      modelsByProvider[targetKey].push({
        id: modelId,
        name: modelInfo.name,
        reasoning: modelInfo.reasoning,
      });
    }
  };

  parseModels('google', 'google');
  parseModels('openai', 'openai');

  const sortModels = (a: ParsedModel, b: ParsedModel) => {
    if (a.reasoning && !b.reasoning) return -1;
    if (!a.reasoning && b.reasoning) return 1;
    return a.id.localeCompare(b.id);
  };

  modelsByProvider.google.sort(sortModels);
  modelsByProvider.openai.sort(sortModels);

  return modelsByProvider;
}

export async function refreshModelCache(fallbackToBundled = false): Promise<ModelCache> {
  try {
    const response = await fetch('https://models.dev/api.json');
    if (!response.ok) {
      throw new Error(`Failed to fetch models: ${response.status}`);
    }
    const data: ModelsAPIResponse = await response.json();
    const parsed = parseModelsData(data);
    await storage.setItem(MODEL_CACHE_KEY, parsed);
    return parsed;
  } catch (error) {
    if (fallbackToBundled) {
      console.warn('Fetching models failed, using bundled cache', error);
      const parsed = parseModelsData(cachedModels as unknown as ModelsAPIResponse);
      await storage.setItem(MODEL_CACHE_KEY, parsed);
      return parsed;
    }
    throw error;
  }
}

export async function getModelsForProvider(
  provider: Provider
): Promise<ParsedModel[]> {
  const cache = await storage.getItem<ModelCache>(MODEL_CACHE_KEY);
  
  if (cache?.[provider]) {
    return cache[provider];
  }
  
  // If cache is empty, return defaults (avoid blocking UI)
  // The background script should have populated this, but safe fallback:
  return [];
}

// Synchronous helper for initial render if needed, but usually we use async
// This one might return empty if not loaded yet
export function getAvailableModels(provider: Provider): ParsedModel[] {
  // This function is deprecated in favor of async getModelsForProvider
  return [];
}
