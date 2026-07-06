import { generateObject } from 'ai';
import { z } from 'zod';
import { REQUIRED_GOOGLE_MODEL_IDS } from '../lib/ai/google-model-policy';
import models from '../lib/ai/models.json';
import { REQUIRED_OPENAI_MODEL_IDS } from '../lib/ai/openai-model-policy';
import { getModel } from '../lib/ai/providers';
import providers from '../lib/ai/providers.json';
import type { ModelConfig, ProviderConfig, ProviderId } from '../lib/types';
import { fetchDeprecatedGoogleModels, fetchGoogleApiModels } from './google-models';
import { fetchOpenAIModelIds } from './openai-models';

const providerConfigs = providers as Record<string, ProviderConfig>;
const modelConfigs = models as Record<string, ModelConfig>;
const smokeSchema = z.object({ ok: z.boolean() });

validateCatalogShape();

const runSmokeTests = process.env.MODEL_SMOKE_TESTS === '1';
const googleApiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;

if (googleApiKey) {
  await validateGoogleModels(googleApiKey, runSmokeTests);
} else {
  console.log(
    'Skipping Google live validation; GEMINI_API_KEY or GOOGLE_API_KEY is not configured',
  );
}

if (process.env.OPENAI_API_KEY) {
  await validateOpenAIModels(process.env.OPENAI_API_KEY, runSmokeTests);
} else {
  console.log('Skipping OpenAI live validation; OPENAI_API_KEY is not configured');
}

if (process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_TEST_MODEL) {
  await smokeProviderModel(
    'openrouter',
    process.env.OPENROUTER_API_KEY,
    process.env.OPENROUTER_TEST_MODEL,
  );
} else {
  console.log(
    'Skipping OpenRouter smoke validation; configure OPENROUTER_API_KEY and OPENROUTER_TEST_MODEL',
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

async function validateGoogleModels(apiKey: string, runSmokeTests: boolean): Promise<void> {
  const [apiModels, deprecatedModels] = await Promise.all([
    fetchGoogleApiModels(apiKey),
    fetchDeprecatedGoogleModels(),
  ]);
  const liveGenerateContentIds = new Set(
    apiModels
      .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model) => model.name.replace(/^models\//, '')),
  );
  const blockedModelIds = new Set(
    deprecatedModels
      .filter((model) => model.isShutdown || model.replacement)
      .map((model) => model.id),
  );

  for (const modelId of REQUIRED_GOOGLE_MODEL_IDS) {
    if (!liveGenerateContentIds.has(modelId)) {
      throw new Error(`Google model is not available for generateContent: ${modelId}`);
    }
    if (blockedModelIds.has(modelId)) {
      throw new Error(`Google model is shut down or has a replacement: ${modelId}`);
    }
    if (runSmokeTests) {
      await smokeProviderModel('google', apiKey, modelId);
    }
  }

  console.log(`Validated ${REQUIRED_GOOGLE_MODEL_IDS.length} Google model IDs`);
}

async function validateOpenAIModels(apiKey: string, runSmokeTests: boolean): Promise<void> {
  const liveModelIds = await fetchOpenAIModelIds(apiKey);

  for (const modelId of REQUIRED_OPENAI_MODEL_IDS) {
    if (!liveModelIds.has(modelId)) {
      throw new Error(`OpenAI model is not available: ${modelId}`);
    }
    if (runSmokeTests) {
      await smokeProviderModel('openai', apiKey, modelId);
    }
  }

  console.log(`Validated ${REQUIRED_OPENAI_MODEL_IDS.length} OpenAI model IDs`);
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
