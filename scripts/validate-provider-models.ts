import { generateObject } from 'ai';
import { z } from 'zod';
import models from '../lib/ai/models.json';
import providers from '../lib/ai/providers.json';
import { getModel } from '../lib/ai/stream';
import type { ModelConfig, ProviderConfig, ProviderId } from '../lib/types';

const GOOGLE_MODELS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const OPENAI_MODELS_ENDPOINT = 'https://api.openai.com/v1/models';

const providerConfigs = providers as Record<string, ProviderConfig>;
const modelConfigs = models as Record<string, ModelConfig>;
const smokeSchema = z.object({ ok: z.boolean() });

validateCatalogShape();

const runSmokeTests = process.env.MODEL_SMOKE_TESTS === '1';
const googleApiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;

if (googleApiKey) {
  await validateLiveModels('google', googleApiKey, await fetchGoogleModelIds(googleApiKey));
} else {
  console.log(
    'Skipping Google live validation; GEMINI_API_KEY or GOOGLE_API_KEY is not configured',
  );
}

if (process.env.OPENAI_API_KEY) {
  const apiKey = process.env.OPENAI_API_KEY;
  await validateLiveModels('openai', apiKey, await fetchOpenAIModelIds(apiKey));
} else {
  console.log('Skipping OpenAI live validation; OPENAI_API_KEY is not configured');
}

if (runSmokeTests && process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_TEST_MODEL) {
  await smokeProviderModel(
    'openrouter',
    process.env.OPENROUTER_API_KEY,
    process.env.OPENROUTER_TEST_MODEL,
  );
} else {
  console.log(
    'Skipping OpenRouter smoke validation; set MODEL_SMOKE_TESTS=1, OPENROUTER_API_KEY, and OPENROUTER_TEST_MODEL',
  );
}

function validateCatalogShape(): void {
  const unsupportedProviderIds = Object.entries(modelConfigs)
    .filter(([_, config]) => !providerConfigs[config.provider])
    .map(([modelId, config]) => `${modelId}:${config.provider}`);

  if (unsupportedProviderIds.length > 0) {
    throw new Error(`Models reference unsupported providers: ${unsupportedProviderIds.join(', ')}`);
  }
}

async function validateLiveModels(
  providerId: ProviderId,
  apiKey: string,
  liveModelIds: Set<string>,
): Promise<void> {
  const modelIds = Object.entries(modelConfigs)
    .filter(([_, config]) => config.provider === providerId)
    .map(([modelId]) => modelId);

  for (const modelId of modelIds) {
    if (!liveModelIds.has(modelId)) {
      throw new Error(`${providerId} model is not available: ${modelId}`);
    }
    if (runSmokeTests) {
      await smokeProviderModel(providerId, apiKey, modelId);
    }
  }

  console.log(`Validated ${modelIds.length} ${providerId} model IDs`);
}

async function fetchGoogleModelIds(apiKey: string): Promise<Set<string>> {
  const response = await fetch(
    `${GOOGLE_MODELS_ENDPOINT}?pageSize=1000&key=${encodeURIComponent(apiKey)}`,
  );
  if (!response.ok) {
    throw new Error(`Google models API request failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as {
    models?: Array<{ name: string; supportedGenerationMethods?: string[] }>;
  };
  return new Set(
    (data.models ?? [])
      .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model) => model.name.replace(/^models\//, '')),
  );
}

async function fetchOpenAIModelIds(apiKey: string): Promise<Set<string>> {
  const response = await fetch(OPENAI_MODELS_ENDPOINT, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) {
    throw new Error(`OpenAI models API request failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as { data?: Array<{ id: string }> };
  return new Set((data.data ?? []).map((model) => model.id));
}

async function smokeProviderModel(
  providerId: ProviderId,
  apiKey: string,
  modelId: string,
): Promise<void> {
  const model = getModel(providerId, apiKey, modelId);
  const result = await generateObject({
    model,
    schema: smokeSchema,
    prompt: 'Return {"ok":true}.',
  });

  if (result.object.ok !== true) {
    throw new Error(
      `Provider smoke test returned an unexpected object for ${providerId}:${modelId}`,
    );
  }
}
