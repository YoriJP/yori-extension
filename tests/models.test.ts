import { describe, expect, it } from 'bun:test';
import models from '../lib/ai/models.json';
import { getModelsForProvider } from '../lib/ai/providers';
import providers from '../lib/ai/providers.json';
import { normalizeSettings } from '../lib/storage';
import { defaultSettings } from '../lib/types';
import {
  MODEL_FAMILIES,
  type ModelsDevCatalog,
  type ModelsDevModel,
  buildModelCatalog,
} from '../scripts/model-catalog';

const TEXT = { input: ['text', 'image'], output: ['text'] };

function model(
  id: string,
  family: string,
  release_date: string,
  extra: Partial<ModelsDevModel> = {},
): ModelsDevModel {
  return { id, name: id, family, release_date, modalities: TEXT, ...extra };
}

function catalogOf(provider: string, entries: ModelsDevModel[]): ModelsDevCatalog {
  return { [provider]: { models: Object.fromEntries(entries.map((entry) => [entry.id, entry])) } };
}

const effort = (...values: string[]) => [{ type: 'effort', values }];

const currentFamilies: ModelsDevCatalog = {
  ...catalogOf('google', [
    model('gemini-lite', 'gemini-flash-lite', '2026-01-01'),
    model('gemini-4-hydrogen', 'gemini', '2026-01-01'),
    model('gemini-flash', 'gemini-flash', '2026-01-01'),
    model('gemini-pro', 'gemini-pro', '2026-01-01'),
  ]),
  ...catalogOf('openai', [
    model('gpt-astra', 'gpt-astra', '2026-01-01'),
    model('gpt-sol', 'gpt-sol', '2026-01-01'),
    model('gpt-luna', 'gpt-luna', '2026-01-01'),
  ]),
};

function withGoogle(entries: ModelsDevModel[]): ModelsDevCatalog {
  const google = { ...currentFamilies.google.models };
  for (const entry of entries) google[entry.id] = entry;
  return { ...currentFamilies, google: { models: google } };
}

describe('shipped model catalog', () => {
  it('defaults to the first Google model', () => {
    expect(defaultSettings.provider).toBe('google');
    expect(defaultSettings.model).toBe(getModelsForProvider('google')[0]?.id);
  });

  it('ships one model per listed family for each provider', () => {
    for (const [provider, families] of Object.entries(MODEL_FAMILIES)) {
      expect(getModelsForProvider(provider)).toHaveLength(families.length);
    }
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
  it('lists families in MODEL_FAMILIES order', () => {
    const { models: picked } = buildModelCatalog(currentFamilies);

    expect(Object.keys(picked)).toEqual([
      'gemini-lite',
      'gemini-4-hydrogen',
      'gemini-flash',
      'gemini-pro',
      'gpt-astra',
      'gpt-sol',
      'gpt-luna',
    ]);
  });

  it('picks the newest text model in a family', () => {
    const { models: picked } = buildModelCatalog(
      withGoogle([
        model('gemini-flash-new', 'gemini-flash', '2026-03-01'),
        model('gemini-flash-deprecated', 'gemini-flash', '2026-04-01', { status: 'deprecated' }),
        model('gemini-flash-latest', 'gemini-flash', '2026-04-01'),
        model('gemini-flash-image', 'gemini-flash', '2026-04-01', {
          modalities: { input: ['text'], output: ['text', 'image'] },
        }),
        model('gemini-flash-tts', 'gemini-flash', '2026-04-01', {
          modalities: { input: ['text'], output: ['audio'] },
        }),
        model('gemini-flash-new-customtools', 'gemini-flash', '2026-03-01'),
      ]),
    );

    expect(picked).toHaveProperty('gemini-flash-new');
    expect(picked).not.toHaveProperty('gemini-flash');
    expect(Object.keys(picked)).toHaveLength(7);
  });

  it('reads Gemini 4 families from the model ID', () => {
    const { models: picked, unlistedFamilies } = buildModelCatalog(
      withGoogle([
        model('gemini-4.5-hydrogen', 'gemini', '2026-05-01'),
        model('gemini-4.5-hydrogen-customtools', 'gemini', '2026-05-01'),
        model('gemini-4-argon', 'gemini', '2026-05-01'),
        model('gemini-embedding-2', 'gemini', '2026-05-01'),
      ]),
      new Date('2026-06-01'),
    );

    expect(picked).toHaveProperty(['gemini-4.5-hydrogen']);
    expect(picked).not.toHaveProperty('gemini-4-hydrogen');
    expect(unlistedFamilies).toEqual([
      { provider: 'google', family: 'gemini-argon', modelId: 'gemini-4-argon' },
    ]);
  });

  it('maps effort levels to thinking levels', () => {
    const { models: picked } = buildModelCatalog({
      ...currentFamilies,
      ...catalogOf('google', [
        model('gemini-lite', 'gemini-flash-lite', '2026-01-01', {
          reasoning_options: effort('minimal', 'low', 'medium', 'high'),
        }),
        model('gemini-4-hydrogen', 'gemini', '2026-01-01', {
          reasoning_options: effort('low', 'medium', 'high', 'xhigh'),
        }),
        model('gemini-flash', 'gemini-flash', '2026-01-01', {
          reasoning_options: [{ type: 'budget_tokens' }],
        }),
        model('gemini-pro', 'gemini-pro', '2026-01-01', { reasoning_options: effort('low') }),
      ]),
      ...catalogOf('openai', [
        model('gpt-astra', 'gpt-astra', '2026-01-01', {
          reasoning_options: effort('low', 'medium', 'high', 'xhigh', 'max'),
        }),
        model('gpt-sol', 'gpt-sol', '2026-01-01'),
        model('gpt-luna', 'gpt-luna', '2026-01-01', { reasoning_options: effort('none', 'low') }),
      ]),
    });

    expect(picked['gemini-lite']?.thinking).toEqual({
      type: 'thinkingLevel',
      minimal: 'minimal',
      low: 'low',
      medium: 'medium',
      high: 'high',
    });
    expect(picked['gemini-4-hydrogen']?.thinking).toEqual({
      type: 'thinkingLevel',
      low: 'low',
      medium: 'medium',
      high: 'high',
    });
    expect(picked['gemini-flash']?.thinking).toBeUndefined();
    expect(picked['gpt-astra']?.thinking).toEqual({
      type: 'reasoningEffort',
      low: 'low',
      medium: 'medium',
      high: 'high',
    });
    expect(picked['gpt-luna']?.thinking).toEqual({
      type: 'reasoningEffort',
      off: 'none',
      low: 'low',
    });
  });

  it('fails when a listed family has no current text model', () => {
    const google = { ...currentFamilies.google.models };
    google['gemini-pro'] = { ...google['gemini-pro'], status: 'deprecated' };

    expect(() => buildModelCatalog({ ...currentFamilies, google: { models: google } })).toThrow(
      'google/gemini-pro',
    );
  });

  it('reports recent families that are neither listed nor ignored', () => {
    const { unlistedFamilies } = buildModelCatalog(
      withGoogle([
        model('gemini-ultra', 'gemini-ultra', '2026-05-01'),
        model('gemini-old', 'gemini-old', '2025-01-01'),
        model('gemma-new', 'gemma', '2026-05-01'),
      ]),
      new Date('2026-06-01'),
    );

    expect(unlistedFamilies).toEqual([
      { provider: 'google', family: 'gemini-ultra', modelId: 'gemini-ultra' },
    ]);
  });
});
