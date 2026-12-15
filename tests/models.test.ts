import { describe, expect, it } from 'bun:test';
import models from '../lib/ai/models.json';
import { getModelsForProvider } from '../lib/ai/providers';
import providers from '../lib/ai/providers.json';
import { normalizeSettings } from '../lib/storage';
import { type ModelConfig, defaultSettings } from '../lib/types';
import {
  type ModelsDevCatalog,
  type ModelsDevModel,
  buildModelCatalog,
  findChangedModels,
  findReviewReasons,
} from '../scripts/model-catalog';
import snapshot from './fixtures/models-dev-2026-11-27.json';

const TODAY = new Date('2026-11-27');

function model(
  id: string,
  release_date: string,
  [input, output]: [number, number],
  extra: Partial<ModelsDevModel> = {},
): ModelsDevModel {
  return {
    id,
    name: id,
    release_date,
    modalities: { input: ['text', 'image'], output: ['text'] },
    structured_output: true,
    cost: { input, output },
    ...extra,
  };
}

const baseline = [
  model('gemini-4-hydrogen', '2026-11-12', [1.5, 7.5]),
  model('gpt-6-luna', '2026-09-22', [0.1, 0.5]),
];

/** The catalog built when models.dev lists `baseline` plus `extra`. */
function refresh(extra: ModelsDevModel[], previous: Record<string, ModelConfig> = {}) {
  const source: ModelsDevCatalog = { google: { models: {} }, openai: { models: {} } };
  for (const entry of [...baseline, ...extra]) {
    source[entry.id.startsWith('gpt') ? 'openai' : 'google'].models[entry.id] = entry;
  }
  return buildModelCatalog(source, TODAY, previous);
}

function pick(provider: string, extra: ModelsDevModel[]): string[] {
  const catalog = refresh(extra);
  return Object.keys(catalog).filter((id) => catalog[id]?.provider === provider);
}

const effort = (...values: string[]) => [{ type: 'effort', values }];

describe('shipped model catalog', () => {
  it('defaults to the first Google model', () => {
    expect(defaultSettings.provider).toBe('google');
    expect(defaultSettings.model).toBe(getModelsForProvider('google')[0]?.id);
  });

  it('only references known providers', () => {
    for (const config of Object.values(models)) {
      expect(providers).toHaveProperty(config.provider);
    }
  });

  it('normalizes removed providers and stale provider models', () => {
    expect(
      normalizeSettings({
        ...defaultSettings,
        provider: 'xai',
        model: 'grok-4-1-fast',
      }).provider,
    ).toBe(defaultSettings.provider);

    expect(
      normalizeSettings({
        ...defaultSettings,
        provider: 'openai',
        model: 'gpt-5.2',
      }).model,
    ).toBe(getModelsForProvider('openai')[0]?.id);
  });

  it('moves a model that left the catalog to the model that replaced it', () => {
    for (const [heir, config] of Object.entries(models as Record<string, ModelConfig>)) {
      for (const departed of Object.keys(config.replaces ?? {})) {
        expect(models).not.toHaveProperty([departed]);
        expect(
          normalizeSettings({ ...defaultSettings, provider: config.provider, model: departed })
            .model,
        ).toBe(heir);
      }
    }
  });

  it('preserves custom providers with a custom baseUrl', () => {
    const normalized = normalizeSettings({
      ...defaultSettings,
      provider: 'custom-ollama',
      model: 'llama3',
      baseUrl: 'http://localhost:11434/v1',
    });

    expect(normalized.provider).toBe('custom-ollama');
    expect(normalized.model).toBe('llama3');
    expect(normalized.baseUrl).toBe('http://localhost:11434/v1');
  });
});

describe('model catalog refresh', () => {
  it('offers the newest model at each price level, cheapest first', () => {
    const catalog = buildModelCatalog(snapshot as ModelsDevCatalog, TODAY);

    expect(Object.keys(catalog)).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-4-hydrogen',
      'gemini-4-neon',
      'gpt-6-luna',
      'gpt-6.1-terra',
      'gpt-6.2-sol',
      'gpt-6.2-astra',
    ]);
  });

  it('lets the newest model take its price level, whatever it is called', () => {
    expect(
      pick('google', [
        model('gemini-4-argon', '2026-10-13', [4, 20]),
        model('gemini-4-carbon', '2026-11-10', [4, 20]),
        model('gemini-5-xenon', '2026-11-20', [5, 22]),
      ]),
    ).toEqual(['gemini-4-hydrogen', 'gemini-5-xenon']);
  });

  it('keeps pricier models when a cheaper one arrives', () => {
    expect(pick('google', [model('gemini-4-lite', '2026-11-20', [0.1, 0.4])])).toEqual([
      'gemini-4-lite',
      'gemini-4-hydrogen',
    ]);
  });

  it('replaces a model with its next version, even at a new price', () => {
    expect(pick('openai', [model('gpt-7-luna', '2026-11-20', [0.4, 2])])).toEqual(['gpt-7-luna']);
  });

  it('replaces a preview with its release, even at a new price', () => {
    expect(
      pick('google', [
        model('gemini-4-neon-preview', '2026-10-01', [2, 10]),
        model('gemini-4-neon', '2026-11-18', [3, 15]),
      ]),
    ).toEqual(['gemini-4-hydrogen', 'gemini-4-neon']);
  });

  it('skips variants, aliases, deprecated, free, and non-chat models', () => {
    expect(
      pick('google', [
        model('gemini-4-hydrogen-customtools', '2026-11-20', [1.5, 7.5]),
        model('gemini-4.1-hydrogen', '2026-11-20', [1.5, 7.5], { status: 'deprecated' }),
        model('gemini-4.1-hydrogen-healthcare', '2026-11-21', [1.6, 8]),
        model('gemini-pro-latest', '2026-11-20', [3, 15]),
        model('gemini-4.5', '2026-11-20', [3, 15], {
          canonical_model_id: 'google/gemini-4-neon-preview',
        }),
        model('gemini-4-ultra', '2026-11-20', [3, 15], { structured_output: false }),
        model('gemini-4-neon', '2026-11-20', [3, 15], { status: 'deprecated' }),
        model('gemma-5', '2026-11-20', [0, 0]),
        model('gemini-embedding-3', '2026-11-20', [0.15, 0], { type: 'embedding' }),
        model('gemini-4-image', '2026-11-20', [3, 30], {
          modalities: { input: ['text'], output: ['text', 'image'] },
        }),
      ]),
    ).toEqual(['gemini-4-hydrogen']);
  });

  it('retires a line with no new version in six months once something newer costs less', () => {
    expect(
      pick('google', [
        model('gemini-3-ultra', '2026-04-01', [10, 50]),
        model('gemini-3-lite', '2026-04-01', [0.1, 0.4]),
      ]),
    ).toEqual(['gemini-3-lite', 'gemini-4-hydrogen']);
  });

  it('hands each model that left to the pick closest to its last price', () => {
    const previous: Record<string, ModelConfig> = {
      'gemini-4-neon': {
        name: 'Neon',
        provider: 'google',
        price: 18,
        replaces: { 'gemini-3.1-pro-preview': 14, 'gemini-3.5-flash-lite': 2.8 },
      },
      'gemini-4-hydrogen': { name: 'Hydrogen', provider: 'google', price: 9 },
    };
    const catalog = refresh(
      [
        model('gemini-3.5-flash-lite', '2026-07-21', [0.3, 2.5]),
        model('gemini-5-xenon', '2026-11-20', [5, 22]),
      ],
      previous,
    );

    expect(catalog['gemini-5-xenon']?.replaces).toEqual({ 'gemini-4-neon': 18 });
    expect(catalog['gemini-4-hydrogen']?.replaces).toEqual({ 'gemini-3.1-pro-preview': 14 });
    expect(catalog['gemini-3.5-flash-lite']?.replaces).toBeUndefined();
  });

  it('maps effort levels to thinking levels', () => {
    const catalog = buildModelCatalog(
      {
        google: {
          models: {
            lite: model('lite', '2026-11-01', [0.3, 2.5], {
              reasoning_options: effort('minimal', 'low', 'medium', 'high'),
            }),
            pro: model('pro', '2026-11-01', [3, 15], {
              reasoning_options: effort('low', 'medium', 'high', 'xhigh'),
            }),
            flash: model('flash', '2026-11-01', [0.75, 3.75], {
              reasoning_options: [{ type: 'budget_tokens' }],
            }),
          },
        },
        openai: {
          models: {
            luna: model('luna', '2026-11-01', [0.1, 0.5], {
              reasoning_options: effort('none', 'low'),
            }),
          },
        },
      },
      TODAY,
    );

    expect(catalog.lite?.thinking).toEqual({
      type: 'thinkingLevel',
      minimal: 'minimal',
      low: 'low',
      medium: 'medium',
      high: 'high',
    });
    expect(catalog.pro?.thinking).toEqual({
      type: 'thinkingLevel',
      low: 'low',
      medium: 'medium',
      high: 'high',
    });
    expect(catalog.flash?.thinking).toBeUndefined();
    expect(catalog.luna?.thinking).toEqual({ type: 'reasoningEffort', off: 'none', low: 'low' });
  });

  it('fails when a provider has no current chat model', () => {
    expect(() =>
      buildModelCatalog(
        { google: { models: { [baseline[0].id]: baseline[0] } }, openai: { models: {} } },
        TODAY,
      ),
    ).toThrow('openai');
  });
});

describe('model catalog update checks', () => {
  const google = (price: number, extra: Partial<ModelConfig> = {}): ModelConfig => ({
    name: 'Gemini',
    provider: 'google',
    price,
    ...extra,
  });
  const published = { lite: google(2), flash: google(5), pro: google(18) };

  it('publishes a new version at a similar price', () => {
    const next = {
      lite: google(2),
      flash: google(5),
      'pro-2': google(20, { replaces: { pro: 18 } }),
    };
    expect(findReviewReasons(published, next)).toEqual([]);
  });

  it('holds an update that moves users to a much pricier model', () => {
    const next = {
      lite: google(2),
      flash: google(5),
      'pro-2': google(30, { replaces: { pro: 18 } }),
    };
    expect(findReviewReasons(published, next)).toEqual([
      'pro moves from pro ($18) to pro-2 ($30).',
    ]);

    // Once approved, the same move doesn't hold later updates.
    const later = {
      lite: google(2),
      flash: google(5),
      'pro-3': google(28, { replaces: { pro: 18, 'pro-2': 30 } }),
    };
    expect(findReviewReasons(next, next)).toEqual([]);
    expect(findReviewReasons(next, later)).toEqual([]);
  });

  it('holds an update that brings back a model much pricier than its replacement', () => {
    const before = { lite: google(2), mid: google(5, { replaces: { pro: 12 } }) };
    const next = { lite: google(2), mid: google(5), pro: google(12) };
    expect(findReviewReasons(before, next)).toEqual(['pro moves from mid ($5) to pro ($12).']);
  });

  it('holds an update that needs many paid tests', () => {
    const next = { ...published, a: google(30), b: google(60), c: google(120), d: google(240) };
    expect(findReviewReasons(published, next)).toEqual(['4 models need paid tests: a, b, c, d.']);
  });

  it('holds an update that changes the default model', () => {
    const next = {
      'lite-2': google(2, { replaces: { lite: 2 } }),
      flash: google(5),
      pro: google(18),
    };
    expect(findReviewReasons(published, next)).toEqual([
      'The default model changes from lite to lite-2.',
    ]);
  });

  it('holds an update that removes most of a provider', () => {
    const next = { lite: google(2, { replaces: { flash: 5, pro: 18 } }) };
    expect(findReviewReasons(published, next)).toEqual([
      '2 of 3 google models are removed at once.',
    ]);
  });

  it('tests models that are new or have new thinking levels, not new prices', () => {
    const next = {
      lite: google(3),
      flash: google(5, { thinking: { type: 'thinkingLevel', low: 'low' } }),
      'pro-2': google(18),
    };
    expect(findChangedModels(published, next)).toEqual(['flash', 'pro-2']);
  });
});
