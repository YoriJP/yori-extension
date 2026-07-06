import type { ModelThinkingConfig } from '../types';

export const OPENAI_MODELS_ENDPOINT = 'https://api.openai.com/v1/models';

export const REQUIRED_OPENAI_MODEL_IDS = [
  'gpt-5.5',
  'gpt-5.4',
  'gpt-5.4-mini',
  'gpt-5.4-nano',
] as const;

export const OPENAI_REASONING_EFFORTS: ModelThinkingConfig = {
  type: 'reasoningEffort',
  off: 'none',
  low: 'low',
  medium: 'medium',
  high: 'high',
};

export function isCuratedOpenAIModelId(modelId: string): boolean {
  return REQUIRED_OPENAI_MODEL_IDS.includes(modelId as (typeof REQUIRED_OPENAI_MODEL_IDS)[number]);
}
