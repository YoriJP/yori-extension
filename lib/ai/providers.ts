import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createXai } from '@ai-sdk/xai';
import type { ModelConfig, ProviderConfig, ProviderId, ThinkingLevel } from '../types';
import bundledModels from './models.json';
import bundledProviders from './providers.json';

const PROVIDERS = bundledProviders as Record<string, ProviderConfig>;
const MODELS = bundledModels as Record<string, ModelConfig>;

export function getAllProviders(): Record<string, ProviderConfig> {
  return PROVIDERS;
}

export function getAllModels(): Record<string, ModelConfig> {
  return MODELS;
}

export function getProviderConfig(providerId: string): ProviderConfig | null {
  return PROVIDERS[providerId] || null;
}

export function getModelConfig(modelId: string): ModelConfig | null {
  if (MODELS[modelId]) return MODELS[modelId];

  const sortedPrefixes = Object.keys(MODELS).sort((a, b) => b.length - a.length);
  for (const prefix of sortedPrefixes) {
    if (modelId.startsWith(prefix)) return MODELS[prefix];
  }

  return null;
}

export function getModelsForProvider(providerId: string): Array<{ id: string; name: string }> {
  return Object.entries(MODELS)
    .filter(([_, config]) => config.provider === providerId)
    .map(([id, config]) => ({ id, name: config.name }));
}

export function getThinkingConfig(modelId: string): ModelConfig['thinking'] | null {
  return getModelConfig(modelId)?.thinking || null;
}

export function buildThinkingOptions(
  providerId: string,
  modelId: string,
  level: ThinkingLevel,
): Record<string, unknown> | undefined {
  if (level === 'default') return undefined;

  const thinkingConfig = getThinkingConfig(modelId);
  if (!thinkingConfig) return undefined;

  const value = thinkingConfig[level];
  if (value === undefined) return undefined;

  switch (thinkingConfig.type) {
    case 'thinkingBudget':
      return { google: { thinkingConfig: { thinkingBudget: value } } };
    case 'thinkingLevel':
      return { google: { thinkingConfig: { thinkingLevel: value } } };
    case 'reasoningEffort':
      if (providerId === 'xai') {
        return { xai: { reasoningEffort: value } };
      }
      return { openai: { reasoningEffort: value } };
    default:
      return undefined;
  }
}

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
    case 'xai':
      return createXai({ apiKey })(modelName);
    case 'openrouter':
      return createOpenAI({ apiKey, baseURL: 'https://openrouter.ai/api/v1' })(modelName);
    default:
      if (!baseUrl) {
        throw new Error(`No base URL configured for provider: ${providerId}`);
      }
      return createOpenAI({ apiKey, baseURL: baseUrl })(modelName);
  }
}

export function getProviderDisplayInfo(providerId: string): { name: string; keyUrl?: string } {
  const config = getProviderConfig(providerId);
  return { name: config?.name || providerId, keyUrl: config?.keyUrl };
}

export function isModelTextInput(providerId: string): boolean {
  return getModelsForProvider(providerId).length === 0;
}
