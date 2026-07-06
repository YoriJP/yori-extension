import { OPENAI_MODELS_ENDPOINT } from '../lib/ai/openai-model-policy';

interface OpenAIModel {
  id: string;
}

interface OpenAIModelsResponse {
  data?: OpenAIModel[];
}

export async function fetchOpenAIModelIds(apiKey: string): Promise<Set<string>> {
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is required to fetch OpenAI models');
  }

  const response = await fetch(OPENAI_MODELS_ENDPOINT, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
  if (!response.ok) {
    throw new Error(`OpenAI models API request failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as OpenAIModelsResponse;
  return new Set((data.data ?? []).map((model) => model.id));
}
