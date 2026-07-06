import {
  GOOGLE_DEPRECATIONS_URL,
  GOOGLE_MODELS_ENDPOINT,
  type GoogleApiModel,
  assertRequiredGoogleModels,
  buildGoogleModelConfig,
  isCuratedGoogleTextModelId,
  normalizeGoogleModelName,
  orderGoogleModelIds,
} from '../lib/ai/google-model-policy';
import type { ModelConfig } from '../lib/types';

export interface GoogleModelCatalog {
  modelIds: string[];
  models: Record<string, ModelConfig>;
}

interface GoogleModelsResponse {
  models?: GoogleApiModel[];
}

interface DeprecatedModel {
  id: string;
  replacement?: string;
  shutdownDate?: Date;
  isShutdown: boolean;
}

export async function fetchGoogleModelCatalog(apiKey: string): Promise<GoogleModelCatalog> {
  const [apiModels, deprecatedModels] = await Promise.all([
    fetchGoogleApiModels(apiKey),
    fetchDeprecatedGoogleModels(),
  ]);

  const deprecatedModelIds = new Set(
    deprecatedModels
      .filter((model) => model.isShutdown || model.replacement)
      .map((model) => model.id),
  );

  const candidateModels = apiModels.filter((model) => {
    const id = normalizeGoogleModelName(model.name);
    return (
      model.supportedGenerationMethods?.includes('generateContent') &&
      isCuratedGoogleTextModelId(id) &&
      !deprecatedModelIds.has(id)
    );
  });

  const modelIds = orderGoogleModelIds(
    candidateModels.map((model) => normalizeGoogleModelName(model.name)),
  );
  assertRequiredGoogleModels(modelIds);

  const apiModelById = new Map(
    candidateModels.map((model) => [normalizeGoogleModelName(model.name), model]),
  );
  const models = Object.fromEntries(
    modelIds.map((modelId) => [
      modelId,
      buildGoogleModelConfig(modelId, apiModelById.get(modelId)?.displayName),
    ]),
  );

  return { modelIds, models };
}

export async function fetchGoogleApiModels(apiKey: string): Promise<GoogleApiModel[]> {
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required to fetch Google models');
  }

  const response = await fetch(`${GOOGLE_MODELS_ENDPOINT}?key=${encodeURIComponent(apiKey)}`);
  if (!response.ok) {
    throw new Error(`Google models API request failed: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as GoogleModelsResponse;
  return data.models ?? [];
}

export async function fetchDeprecatedGoogleModels(): Promise<DeprecatedModel[]> {
  const response = await fetch(GOOGLE_DEPRECATIONS_URL);
  if (!response.ok) {
    throw new Error(
      `Google deprecations request failed: ${response.status} ${response.statusText}`,
    );
  }

  return parseDeprecatedGoogleModels(await response.text());
}

export function parseDeprecatedGoogleModels(html: string): DeprecatedModel[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return [...html.matchAll(/<tr(?<attrs>[^>]*)>(?<content>[\s\S]*?)<\/tr>/g)]
    .map((match): DeprecatedModel | null => {
      const rowHtml = match.groups?.content ?? '';
      const codes = [...rowHtml.matchAll(/<code[^>]*>(?<code>[^<]+)<\/code>/g)].map((codeMatch) =>
        decodeHtml(codeMatch.groups?.code ?? '').trim(),
      );
      const id = codes[0];
      if (!id?.startsWith('gemini-')) return null;

      const cells = [...rowHtml.matchAll(/<td[^>]*>(?<cell>[\s\S]*?)<\/td>/g)].map((cellMatch) =>
        decodeHtml(stripTags(cellMatch.groups?.cell ?? '')).trim(),
      );
      const shutdownDate = parseShutdownDate(cells[2]);
      const rowClasses = match.groups?.attrs ?? '';

      return {
        id,
        replacement: codes[1],
        shutdownDate,
        isShutdown:
          rowClasses.includes('row-gray') || (shutdownDate ? shutdownDate <= today : false),
      };
    })
    .filter((model): model is DeprecatedModel => model !== null);
}

function parseShutdownDate(value: string | undefined): Date | undefined {
  if (!value || /no shutdown date announced/i.test(value)) return undefined;

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) return undefined;

  parsedDate.setHours(0, 0, 0, 0);
  return parsedDate;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ');
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}
