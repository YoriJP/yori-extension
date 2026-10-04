export const OPENAI_MODELS_ENDPOINT = 'https://api.openai.com/v1/models';

export const REQUIRED_OPENAI_MODEL_IDS = ['gpt-6-astra', 'gpt-6.1-sol', 'gpt-6-luna'] as const;

export function isCuratedOpenAIModelId(modelId: string): boolean {
  return REQUIRED_OPENAI_MODEL_IDS.includes(modelId as (typeof REQUIRED_OPENAI_MODEL_IDS)[number]);
}
