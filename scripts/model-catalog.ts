import type { ModelConfig, ModelThinkingConfig } from '../lib/types';

export const MODELS_DEV_URL = 'https://models.dev/api.json';

// The providers the catalog lists, and how each one sets a thinking level.
const THINKING_TYPES: Record<string, ModelThinkingConfig['type']> = {
  google: 'thinkingLevel',
  openai: 'reasoningEffort',
};

// A line with no new version in this long is treated as abandoned, even when nothing newer
// costs the same.
const STALE_AFTER_DAYS = 180;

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
  release_date: string;
  /** Set only on models that aren't chat models, such as `embedding`, `image`, or `speech`. */
  type?: string;
  status?: string;
  modalities: { input: string[]; output: string[] };
  reasoning_options?: Array<{ type: string; values?: string[] }> | null;
  /** USD per million tokens. */
  cost?: { input: number; output: number };
}

export type ModelsDevCatalog = Record<string, { models: Record<string, ModelsDevModel> }>;

export async function fetchModelsDev(): Promise<ModelsDevCatalog> {
  const response = await fetch(MODELS_DEV_URL);
  if (!response.ok) {
    throw new Error(`models.dev request failed: ${response.status} ${response.statusText}`);
  }
  return (await response.json()) as ModelsDevCatalog;
}

// Model names no longer say how fast or capable a model is (Gemini 4 Neon, GPT-6 Sol), but prices
// still do. So each provider gets one model per price level, cheapest first: the newest current
// chat model at that level. The first Google model is the default, and the first model of each
// provider is where settings land when a saved model leaves the catalog.
export function buildModelCatalog(
  source: ModelsDevCatalog,
  today = new Date(),
): Record<string, ModelConfig> {
  const catalog: Record<string, ModelConfig> = {};

  for (const provider of Object.keys(THINKING_TYPES)) {
    const picks = pickModels(Object.values(source[provider]?.models ?? {}), today);
    if (picks.length === 0) throw new Error(`models.dev has no current chat model for ${provider}`);
    for (const model of picks) catalog[model.id] = toModelConfig(provider, model);
  }

  return catalog;
}

function pickModels(models: ModelsDevModel[], today: Date): ModelsDevModel[] {
  const chat = models.filter(isChatModel);
  const lines = newestBy(
    chat.filter((model) => !isVariant(model, chat)),
    lineOf,
  );

  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - STALE_AFTER_DAYS);
  const current = lines.filter((model) => new Date(model.release_date) >= cutoff);

  return newestBy(current, priceLevel).toSorted((a, b) => price(a) - price(b));
}

// `-latest` aliases can move to another model without a catalog change. Free models, such as Gemma
// on Google's free tier, have no price to place them by.
function isChatModel(model: ModelsDevModel): boolean {
  return (
    (!model.type || model.type === 'chat') &&
    model.status !== 'deprecated' &&
    !model.id.endsWith('-latest') &&
    model.modalities.input.includes('text') &&
    model.modalities.output.length === 1 &&
    model.modalities.output[0] === 'text' &&
    price(model) > 0
  );
}

// A variant, such as gpt-6.2-sol-healthcare or gemini-3.1-pro-preview-customtools, is another
// model's ID plus a suffix, at the same price.
function isVariant(model: ModelsDevModel, models: ModelsDevModel[]): boolean {
  return models.some((base) => model.id.startsWith(`${base.id}-`) && price(base) === price(model));
}

// A line is a model ID without its version: gpt-5.6-luna and gpt-6-luna are both gpt-luna. A new
// version replaces the old one even when its price changed.
function lineOf(model: ModelsDevModel): string {
  return model.id.replace(/-\d+(?:\.\d+)?(?=-|$)/, '');
}

// Prices within a factor of two share a level.
function priceLevel(model: ModelsDevModel): number {
  return Math.floor(Math.log2(price(model)));
}

function price(model: ModelsDevModel): number {
  return (model.cost?.input ?? 0) + (model.cost?.output ?? 0);
}

function newestBy<K>(models: ModelsDevModel[], keyOf: (model: ModelsDevModel) => K) {
  const newest = new Map<K, ModelsDevModel>();
  for (const model of models) {
    const key = keyOf(model);
    const current = newest.get(key);
    if (
      !current ||
      model.release_date > current.release_date ||
      (model.release_date === current.release_date && model.id < current.id)
    ) {
      newest.set(key, model);
    }
  }
  return [...newest.values()];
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
