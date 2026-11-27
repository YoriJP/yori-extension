import { describe, expect, it } from 'bun:test';
import models from '../lib/ai/models.json';
import { getModelsForProvider } from '../lib/ai/providers';
import providers from '../lib/ai/providers.json';
import { normalizeSettings } from '../lib/storage';
import { defaultSettings } from '../lib/types';
import {
  type ModelsDevCatalog,
  type ModelsDevModel,
  buildModelCatalog,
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
    cost: { input, output },
    ...extra,
  };
}

const baseline = [
  model('gemini-4-hydrogen', '2026-11-12', [1.5, 7.5]),
  model('gpt-6-luna', '2026-09-22', [0.1, 0.5]),
];

/** IDs the catalog offers for a provider, given models.dev listing `baseline` plus `extra`. */
function pick(provider: string, extra: ModelsDevModel[]): string[] {
  const source: ModelsDevCatalog = { google: { models: {} }, openai: { models: {} } };
  for (const entry of [...baseline, ...extra]) {
    source[entry.id.startsWith('gpt') ? 'openai' : 'google'].models[entry.id] = entry;
  }
  const catalog = buildModelCatalog(source, TODAY);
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
      'gpt-5.6',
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

  it('skips variants, aliases, deprecated, free, and non-chat models', () => {
    expect(
      pick('google', [
        model('gemini-4-hydrogen-customtools', '2026-11-20', [1.5, 7.5]),
        model('gemini-pro-latest', '2026-11-20', [3, 15]),
        model('gemini-4-neon', '2026-11-20', [3, 15], { status: 'deprecated' }),
        model('gemma-5', '2026-11-20', [0, 0]),
        model('gemini-embedding-3', '2026-11-20', [0.15, 0], { type: 'embedding' }),
        model('gemini-4-image', '2026-11-20', [3, 30], {
          modalities: { input: ['text'], output: ['text', 'image'] },
        }),
      ]),
    ).toEqual(['gemini-4-hydrogen']);
  });

  it('drops a model whose line has had no new version in six months', () => {
    expect(pick('google', [model('gemini-3-ultra', '2026-04-01', [10, 50])])).toEqual([
      'gemini-4-hydrogen',
    ]);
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
