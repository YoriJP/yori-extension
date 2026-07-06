import type { ModelConfig, ModelThinkingConfig } from '../types';

export const GOOGLE_MODELS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
export const GOOGLE_DEPRECATIONS_URL = 'https://ai.google.dev/gemini-api/docs/deprecations';

export const DEFAULT_GOOGLE_MODEL = 'gemini-3.1-flash-lite';

export const REQUIRED_GOOGLE_MODEL_IDS = [
  DEFAULT_GOOGLE_MODEL,
  'gemini-3.5-flash',
  'gemini-3.1-pro-preview',
] as const;

const GOOGLE_MODEL_ORDER = [...REQUIRED_GOOGLE_MODEL_IDS];

const GOOGLE_MODEL_DISPLAY_NAMES: Record<string, string> = {
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash Lite',
  'gemini-3.5-flash': 'Gemini 3.5 Flash',
  'gemini-3.1-pro-preview': 'Gemini 3.1 Pro Preview',
};

const FLASH_THINKING_LEVELS: ModelThinkingConfig = {
  type: 'thinkingLevel',
  minimal: 'minimal',
  low: 'low',
  medium: 'medium',
  high: 'high',
};

const PRO_THINKING_LEVELS: ModelThinkingConfig = {
  type: 'thinkingLevel',
  low: 'low',
  high: 'high',
};

const GOOGLE_MODEL_THINKING_CONFIGS: Record<string, ModelThinkingConfig> = {
  'gemini-3.1-flash-lite': FLASH_THINKING_LEVELS,
  'gemini-3.5-flash': FLASH_THINKING_LEVELS,
  'gemini-3.1-pro-preview': PRO_THINKING_LEVELS,
};

const GOOGLE_NON_TEXT_MODEL_PATTERNS = [
  'antigravity',
  'audio',
  'computer-use',
  'customtools',
  'deep-research',
  'embedding',
  'image',
  'imagen',
  'latest',
  'live',
  'lyria',
  'native-audio',
  'omni',
  'robotics',
  'tts',
  'veo',
];

export interface GoogleApiModel {
  name: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
}

export function normalizeGoogleModelName(name: string): string {
  return name.replace(/^models\//, '');
}

export function isCuratedGoogleTextModelId(modelId: string): boolean {
  if (!modelId.startsWith('gemini-')) return false;
  return !GOOGLE_NON_TEXT_MODEL_PATTERNS.some((pattern) => modelId.includes(pattern));
}

export function orderGoogleModelIds(modelIds: string[]): string[] {
  const uniqueIds = [...new Set(modelIds)];

  return uniqueIds.sort((a, b) => {
    const aIndex = GOOGLE_MODEL_ORDER.indexOf(a as (typeof GOOGLE_MODEL_ORDER)[number]);
    const bIndex = GOOGLE_MODEL_ORDER.indexOf(b as (typeof GOOGLE_MODEL_ORDER)[number]);

    if (aIndex !== -1 || bIndex !== -1) {
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    }

    return b.localeCompare(a, 'en');
  });
}

export function buildGoogleModelConfig(modelId: string, displayName?: string): ModelConfig {
  const config: ModelConfig = {
    name: GOOGLE_MODEL_DISPLAY_NAMES[modelId] ?? displayName ?? formatGoogleModelName(modelId),
    provider: 'google',
  };

  const thinking = GOOGLE_MODEL_THINKING_CONFIGS[modelId];
  if (thinking) config.thinking = thinking;

  return config;
}

export function assertRequiredGoogleModels(modelIds: Iterable<string>): void {
  const availableIds = new Set(modelIds);
  const missingIds = REQUIRED_GOOGLE_MODEL_IDS.filter((modelId) => !availableIds.has(modelId));

  if (missingIds.length > 0) {
    throw new Error(`Missing required Google model IDs: ${missingIds.join(', ')}`);
  }
}

function formatGoogleModelName(modelId: string): string {
  return modelId
    .replace(/^gemini-/, 'Gemini ')
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
