// Checks lib/ai/models.json against the providers. Pass the published list to also check the update
// from it: each new or changed model translates a word at every thinking level it offers, and
// changes that need the owner's approval fail unless APPROVAL_CODE matches this exact update.
import { appendFile } from 'node:fs/promises';
import type { ModelCatalog } from '../lib/ai/catalog';
import { parseModelCatalog } from '../lib/ai/catalog-update';
import models from '../lib/ai/models.json';
import { translate } from '../lib/ai/translate';
import { setApiKeyStore, updateSettings } from '../lib/storage';
import type { ThinkingLevel } from '../lib/types';
import { findChangedModels, findReviewReasons } from './model-catalog';

const GOOGLE_MODELS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const OPENAI_MODELS_ENDPOINT = 'https://api.openai.com/v1/models';
const TRANSLATE_TIMEOUT_MS = 60_000;

const PROVIDERS: Record<
  string,
  { apiKey?: string; fetchModelIds: (apiKey: string) => Promise<Set<string>> }
> = {
  google: {
    apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
    fetchModelIds: fetchGoogleModelIds,
  },
  openai: { apiKey: process.env.OPENAI_API_KEY, fetchModelIds: fetchOpenAIModelIds },
};

const catalog = parseModelCatalog(models);
const publishedPath = process.argv[2];

const problems = await findProblems();
if (problems.length > 0) {
  const report = problems.map((problem) => `- ${problem}`).join('\n');
  console.error(report);
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `problems<<END_PROBLEMS\n${report}\nEND_PROBLEMS\n`,
    );
  }
  process.exit(1);
}

async function findProblems(): Promise<string[]> {
  const unavailable = await findUnavailableModels();
  if (!publishedPath || unavailable.length > 0) return unavailable;

  const published = (await Bun.file(publishedPath).json()) as ModelCatalog;
  const reasons = findReviewReasons(published, catalog);
  const code = new Bun.CryptoHasher('sha256')
    .update(JSON.stringify([published, catalog]))
    .digest('hex')
    .slice(0, 8);
  if (reasons.length > 0 && process.env.APPROVAL_CODE !== code) {
    return [...reasons, `To publish it anyway, run the workflow with approval code ${code}.`];
  }

  const changed = findChangedModels(published, catalog);
  const knownFailures = (process.env.LAST_PROBLEMS ?? '')
    .split('\n')
    .filter((line) => changed.some((id) => line.startsWith(`- ${id} failed`)));
  if (knownFailures.length > 0) return knownFailures.map((line) => line.slice(2));

  // Translations cost money and one failure blocks the update, so stop there.
  for (const modelId of changed) {
    const failure = await findTranslationFailure(modelId);
    if (failure) return [failure];
  }
  return [];
}

async function findUnavailableModels(): Promise<string[]> {
  const found: string[] = [];
  for (const [provider, { apiKey, fetchModelIds }] of Object.entries(PROVIDERS)) {
    if (!apiKey) {
      if (publishedPath) found.push(`The ${provider} API key is not configured.`);
      else console.log(`Skipping ${provider}; its API key is not configured`);
      continue;
    }
    try {
      const liveIds = await fetchModelIds(apiKey);
      const ids = Object.keys(catalog).filter((id) => catalog[id]?.provider === provider);
      const missing = ids.filter((id) => !liveIds.has(id));
      found.push(...missing.map((id) => `${provider} does not list ${id}.`));
      console.log(`${provider} lists ${ids.length - missing.length} of ${ids.length} models`);
    } catch (err) {
      found.push(`${provider} models could not be listed: ${describe(err)}`);
    }
  }
  return found;
}

/** Translates through the same code as the extension, with settings in the fake browser's storage. */
async function findTranslationFailure(modelId: string): Promise<string | null> {
  const { provider = '', thinking } = catalog[modelId] ?? {};
  const apiKeys = { [provider]: PROVIDERS[provider]?.apiKey ?? '' };
  setApiKeyStore({ read: async () => apiKeys, write: async () => {} });

  const levels = Object.keys(thinking ?? {}).filter((key) => key !== 'type') as ThinkingLevel[];
  for (const thinkingLevel of ['default' as const, ...levels]) {
    try {
      await updateSettings({
        provider,
        model: modelId,
        thinkingLevel,
        nativeLanguage: 'en',
        learningLanguage: 'ja',
      });
      const { result } = await translate({
        text: '図書館',
        mode: 'translate',
        signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
      });
      if (!('translation' in result) || !/library/i.test(result.translation)) {
        throw new Error(`unexpected translation ${JSON.stringify(result)}`);
      }
      console.log(`${modelId} translates at thinking level ${thinkingLevel}`);
    } catch (err) {
      return `${modelId} failed at thinking level ${thinkingLevel}: ${describe(err)}`;
    }
  }
  return null;
}

function describe(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).replace(/\s+/g, ' ');
}

async function fetchGoogleModelIds(apiKey: string): Promise<Set<string>> {
  const response = await fetch(`${GOOGLE_MODELS_ENDPOINT}?pageSize=1000`, {
    headers: { 'x-goog-api-key': apiKey },
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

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
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

  const data = (await response.json()) as { data?: Array<{ id: string }> };
  return new Set((data.data ?? []).map((model) => model.id));
}
