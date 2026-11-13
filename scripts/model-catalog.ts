import type { ModelConfig, ModelThinkingConfig } from '../lib/types';

export const MODELS_DEV_URL = 'https://models.dev/api.json';

// The selector shows the newest text model of each family, in this order. The first
// Google model is the default, and the first model of each provider is where settings
// land when a saved model leaves the catalog. Gemini 4 Hydrogen succeeds the Flash family;
// gemini-flash stays listed so saved Flash selections don't fall back to Flash Lite.
export const MODEL_FAMILIES: Record<string, string[]> = {
  google: ['gemini-flash-lite', 'gemini-hydrogen', 'gemini-flash', 'gemini-pro'],
  openai: ['gpt-astra', 'gpt-sol', 'gpt-luna'],
};

// Families we decided not to offer. Any other family with a recent text model is
// reported so someone decides whether to list or ignore it.
export const IGNORED_FAMILIES: Record<string, string[]> = {
  google: ['gemini', 'gemma'],
  openai: ['gpt', 'gpt-codex', 'gpt-codex-spark', 'gpt-mini', 'gpt-nano', 'gpt-pro', 'gpt-terra'],
};

const NEW_FAMILY_WINDOW_DAYS = 120;

const THINKING_TYPES: Record<string, ModelThinkingConfig['type']> = {
  google: 'thinkingLevel',
  openai: 'reasoningEffort',
};

// Provider effort values mapped to our ThinkingLevel keys. Levels above high are not offered.
const EFFORT_LEVELS: Record<string, string> = {
  none: 'off',
  minimal: 'minimal',
  low: 'low',
  medium: 'medium',
  high: 'high',
};

export interface ModelsDevModel {
  id: string;
  name: string;
  family?: string;
  release_date: string;
  status?: string;
  modalities: { input: string[]; output: string[] };
  reasoning_options?: Array<{ type: string; values?: string[] }> | null;
}

export type ModelsDevCatalog = Record<string, { models: Record<string, ModelsDevModel> }>;

export interface ModelCatalog {
  models: Record<string, ModelConfig>;
  unlistedFamilies: Array<{ provider: string; family: string; modelId: string }>;
}

export async function fetchModelsDev(): Promise<ModelsDevCatalog> {
  const response = await fetch(MODELS_DEV_URL);
  if (!response.ok) {
    throw new Error(`models.dev request failed: ${response.status} ${response.statusText}`);
  }
  return (await response.json()) as ModelsDevCatalog;
}

export function buildModelCatalog(source: ModelsDevCatalog, today = new Date()): ModelCatalog {
  const models: Record<string, ModelConfig> = {};
  const unlistedFamilies: ModelCatalog['unlistedFamilies'] = [];

  for (const [provider, families] of Object.entries(MODEL_FAMILIES)) {
    const candidates = Object.values(source[provider]?.models ?? {}).filter(isTextModel);

    for (const family of families) {
      const model = newestModel(candidates.filter((candidate) => familyOf(candidate) === family));
      if (!model) throw new Error(`models.dev has no current text model in ${provider}/${family}`);
      models[model.id] = toModelConfig(provider, model);
    }

    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() - NEW_FAMILY_WINDOW_DAYS);
    const known = new Set([...families, ...(IGNORED_FAMILIES[provider] ?? [])]);
    const otherFamilies = new Set(
      candidates.flatMap((candidate) => {
        const family = familyOf(candidate);
        return family ? [family] : [];
      }),
    );

    for (const family of otherFamilies) {
      if (known.has(family)) continue;
      const model = newestModel(candidates.filter((candidate) => familyOf(candidate) === family));
      if (model && new Date(model.release_date) >= cutoff) {
        unlistedFamilies.push({ provider, family, modelId: model.id });
      }
    }
  }

  return { models, unlistedFamilies };
}

// models.dev files Gemini 4 models under the generic `gemini` family, so their family comes
// from the ID instead: gemini-4-hydrogen belongs to gemini-hydrogen.
function familyOf(model: ModelsDevModel): string | undefined {
  const named = model.family === 'gemini' ? /^gemini-\d+(?:\.\d+)?-([a-z]+)$/.exec(model.id) : null;
  return named ? `gemini-${named[1]}` : model.family;
}

function isTextModel(model: ModelsDevModel): boolean {
  return (
    model.status !== 'deprecated' &&
    !model.id.endsWith('-latest') &&
    model.modalities.input.includes('text') &&
    model.modalities.output.length === 1 &&
    model.modalities.output[0] === 'text'
  );
}

// Same-day releases of a family are variants such as "-customtools"; the shortest ID is the base model.
function newestModel(models: ModelsDevModel[]): ModelsDevModel | undefined {
  return models.toSorted(
    (a, b) => b.release_date.localeCompare(a.release_date) || a.id.length - b.id.length,
  )[0];
}

function toModelConfig(provider: string, model: ModelsDevModel): ModelConfig {
  const config: ModelConfig = { name: model.name, provider };

  const effort = model.reasoning_options?.find((option) => option.type === 'effort');
  const levels = (effort?.values ?? []).filter((value) => EFFORT_LEVELS[value]);
  const thinkingType = THINKING_TYPES[provider];
  if (thinkingType && levels.length > 0) {
    config.thinking = {
      type: thinkingType,
      ...Object.fromEntries(levels.map((value) => [EFFORT_LEVELS[value], value])),
    };
  }

  return config;
}
