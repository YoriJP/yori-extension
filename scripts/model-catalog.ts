import type { ModelConfig, ModelThinkingConfig } from '../lib/types';

export const MODELS_DEV_URL = 'https://models.dev/api.json';

// The providers the catalog lists, and how each one sets a thinking level.
const THINKING_TYPES: Record<string, ModelThinkingConfig['type']> = {
  google: 'thinkingLevel',
  openai: 'reasoningEffort',
};

// A line with no new version in this long is retired once something newer costs less. Until then
// it stays, so an old model that is still the cheapest way in isn't lost.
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
  /** `provider/id` of the model this one serves; another model's ID makes this one an alias. */
  canonical_model_id?: string | null;
  structured_output?: boolean;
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
// chat model at that level. The first Google model is the default.
//
// A saved model that leaves the catalog should land on a model at a similar price, not on the
// cheapest one. So every model that has left `previous`, the catalog being refreshed, keeps its
// last price and goes to the closest pick's `replaces`.
export function buildModelCatalog(
  source: ModelsDevCatalog,
  today = new Date(),
  previous: Record<string, ModelConfig> = {},
): Record<string, ModelConfig> {
  const catalog: Record<string, ModelConfig> = {};

  for (const provider of Object.keys(THINKING_TYPES)) {
    const models = source[provider]?.models ?? {};
    const picks = pickModels(provider, Object.values(models), today);
    if (picks.length === 0) throw new Error(`models.dev has no current chat model for ${provider}`);
    for (const model of picks) catalog[model.id] = toModelConfig(provider, model);

    const retired = new Map<string, number>();
    for (const [id, config] of Object.entries(previous)) {
      if (config.provider !== provider) continue;
      for (const [oldId, oldPrice] of Object.entries(config.replaces ?? {})) {
        retired.set(oldId, oldPrice);
      }
      const lastPrice = config.price ?? price(models[id]);
      if (lastPrice > 0) retired.set(id, lastPrice);
    }
    for (const [id, lastPrice] of retired) {
      if (catalog[id]) continue;
      const heir = catalog[closestInPrice(lastPrice, picks).id];
      if (heir) heir.replaces = { ...heir.replaces, [id]: lastPrice };
    }
  }

  return catalog;
}

// A user pays for their own requests, so an update shouldn't move them to a much pricier model unseen.
const MAX_PRICE_RATIO = 1.5;

// Testing a model costs a few requests, so an unusually large update waits for approval first.
const MAX_TESTED_MODELS = 3;

/** Reasons the owner should look at an update before it reaches users; none if it can publish. */
export function findReviewReasons(
  previous: Record<string, ModelConfig>,
  next: Record<string, ModelConfig>,
): string[] {
  const reasons: string[] = [];
  const idsFor = (catalog: Record<string, ModelConfig>, provider: string) =>
    Object.keys(catalog).filter((id) => catalog[id]?.provider === provider);

  const [oldDefault] = idsFor(previous, 'google');
  const [newDefault] = idsFor(next, 'google');
  if (oldDefault !== newDefault) {
    reasons.push(`The default model changes from ${oldDefault} to ${newDefault}.`);
  }

  // Saved settings can hold any model that was ever listed, including one that left and came back.
  const known = [previous, next].flatMap((catalog) =>
    Object.entries(catalog).flatMap(([id, config]) => [id, ...Object.keys(config.replaces ?? {})]),
  );
  for (const id of new Set(known)) {
    const from = servedBy(previous, id);
    const to = servedBy(next, id);
    if (!from || !to || from === to) continue;
    const oldPrice = previous[from]?.price ?? 0;
    const newPrice = next[to]?.price ?? 0;
    if (newPrice > oldPrice * MAX_PRICE_RATIO) {
      reasons.push(`${id} moves from ${from} ($${oldPrice}) to ${to} ($${newPrice}).`);
    }
  }

  for (const provider of Object.keys(THINKING_TYPES)) {
    const before = idsFor(previous, provider);
    const removed = before.filter((id) => !next[id]);
    if (removed.length > before.length / 2) {
      reasons.push(`${removed.length} of ${before.length} ${provider} models are removed at once.`);
    }
  }

  const untested = findChangedModels(previous, next);
  if (untested.length > MAX_TESTED_MODELS) {
    reasons.push(`${untested.length} models need paid tests: ${untested.join(', ')}.`);
  }

  return reasons;
}

/** The model someone who saved `id` uses. */
function servedBy(catalog: Record<string, ModelConfig>, id: string): string | undefined {
  if (catalog[id]) return id;
  return Object.keys(catalog).find((heir) => catalog[heir]?.replaces?.[id] !== undefined);
}

/** Models users haven't had before, or whose thinking levels changed. */
export function findChangedModels(
  previous: Record<string, ModelConfig>,
  next: Record<string, ModelConfig>,
): string[] {
  return Object.keys(next).filter(
    (id) => !Bun.deepEquals(previous[id]?.thinking, next[id]?.thinking) || !previous[id],
  );
}

function pickModels(provider: string, models: ModelsDevModel[], today: Date): ModelsDevModel[] {
  const named = models.filter((model) => !isAlias(provider, model));
  const lines = newestBy(
    named.filter((model) => isChatModel(model) && !isVariant(model, named)),
    lineOf,
  );

  const cutoff = new Date(today.getTime() - STALE_AFTER_DAYS * 86_400_000).toISOString();
  const current = lines.filter(
    (model) =>
      model.release_date >= cutoff.slice(0, 10) ||
      !lines.some(
        (other) => other.release_date > model.release_date && price(other) < price(model),
      ),
  );

  return newestBy(current, priceLevel).toSorted((a, b) => price(a) - price(b));
}

// An alias, such as gemini-pro-latest or gpt-5.6, serves another model, so it could change under
// the catalog without a refresh.
function isAlias(provider: string, model: ModelsDevModel): boolean {
  return (
    Boolean(model.canonical_model_id) && model.canonical_model_id !== `${provider}/${model.id}`
  );
}

// Yori asks every model for schema-constrained output. Free models, such as Gemma on Google's free
// tier, have no price to place them by.
function isChatModel(model: ModelsDevModel): boolean {
  return (
    (!model.type || model.type === 'chat') &&
    model.status !== 'deprecated' &&
    !model.id.endsWith('-latest') &&
    model.structured_output === true &&
    model.modalities.input.includes('text') &&
    model.modalities.output.length === 1 &&
    model.modalities.output[0] === 'text' &&
    price(model) > 0
  );
}

// A variant, such as gpt-6.2-sol-healthcare or gemini-3.1-pro-preview-customtools, is another
// model's ID plus a suffix, at the same price level. It stays out even after its base is deprecated.
function isVariant(model: ModelsDevModel, models: ModelsDevModel[]): boolean {
  return models.some(
    (base) => model.id.startsWith(`${base.id}-`) && priceLevel(base) === priceLevel(model),
  );
}

// A line is a model ID without its version or `-preview`: gpt-5.6-luna and gpt-6-luna are both
// gpt-luna, and gemini-3.1-pro-preview is gemini-pro. A new version replaces the old one even when
// its price changed.
function lineOf(model: ModelsDevModel): string {
  return model.id.replace(/-\d+(?:\.\d+)?(?=-|$)/, '').replace(/-preview$/, '');
}

// Prices in the same power of two share a level: $8 to $15.99 per million tokens in and out is one.
function priceLevel(model: ModelsDevModel): number {
  return Math.floor(Math.log2(price(model)));
}

function price(model: ModelsDevModel | undefined): number {
  return (model?.cost?.input ?? 0) + (model?.cost?.output ?? 0);
}

function closestInPrice(target: number, picks: ModelsDevModel[]): ModelsDevModel {
  const distance = (pick: ModelsDevModel) => Math.abs(Math.log2(price(pick) / target));
  return picks.reduce((best, pick) => (distance(pick) < distance(best) ? pick : best));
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
  const config: ModelConfig = { name: model.name, provider, price: price(model) };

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
