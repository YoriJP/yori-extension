import { afterEach, beforeEach, describe, expect, it, setSystemTime, spyOn } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';
import { bundledCatalog, loadModelCatalog } from '../lib/ai/catalog';
import { updateModelCatalog } from '../lib/ai/catalog-update';
import { buildThinkingOptions, getModelsForProvider } from '../lib/ai/providers';
import { getSettings, setApiKeyStore, updateSettings, watchSettings } from '../lib/storage';

const HOUR = 60 * 60 * 1000;

const bundledGoogleModels = Object.keys(bundledCatalog).filter(
  (id) => bundledCatalog[id]?.provider === 'google',
);

// Workflows run these tests with newer lists, so don't count on a particular model being in one.
const savedModel = bundledGoogleModels.at(-1) ?? '';

const published = {
  'gemini-9-lite': { name: 'Gemini 9 Lite', provider: 'google', price: 2 },
  'gemini-9-pro': {
    name: 'Gemini 9 Pro',
    provider: 'google',
    price: 18,
    thinking: { type: 'thinkingLevel', low: 'low', high: 'high' },
    replaces: { [savedModel]: 18 },
  },
  'gpt-9-luna': { name: 'GPT-9 Luna', provider: 'openai', price: 1 },
};

const fetchSpy = spyOn(globalThis, 'fetch');
const warnSpy = spyOn(console, 'warn');

function serve(body: unknown, status = 200) {
  fetchSpy.mockImplementation((async () => Response.json(body, { status })) as never);
}

function googleModels() {
  return getModelsForProvider('google').map((model) => model.id);
}

beforeEach(() => {
  fakeBrowser.reset();
  fetchSpy.mockReset();
  warnSpy.mockImplementation(() => {});
  setApiKeyStore({ read: async () => ({}), write: async () => {} });
  setSystemTime(new Date('2026-12-15T00:00:00Z'));
});

afterEach(async () => {
  setSystemTime();
  fakeBrowser.reset();
  await loadModelCatalog();
});

describe('published model list', () => {
  it('reaches an installed copy and moves a saved model to its replacement', async () => {
    await updateSettings({ provider: 'google', model: savedModel });
    serve(published);

    await updateModelCatalog();

    expect((await getSettings()).model).toBe('gemini-9-pro');
    expect(googleModels()).toEqual(['gemini-9-lite', 'gemini-9-pro']);
    expect(buildThinkingOptions('gemini-9-pro', 'high')).toEqual({
      google: { thinkingConfig: { thinkingLevel: 'high' } },
    });
  });

  it('sets the default model for someone who has not picked one', async () => {
    serve(published);
    await updateModelCatalog();
    expect((await getSettings()).model).toBe('gemini-9-lite');
  });

  it('keeps its order in Chrome, whose storage sorts object keys', async () => {
    const sortKeys = (value: unknown): unknown =>
      value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => (a < b ? -1 : 1))
              .map(([key, item]) => [key, sortKeys(item)]),
          )
        : value;
    serve({ 'gemini-9-zinc': published['gemini-9-lite'], ...published });
    await updateModelCatalog();
    const stored = await fakeBrowser.storage.local.get();
    await fakeBrowser.storage.local.set(sortKeys(stored) as Record<string, unknown>);

    expect((await getSettings()).model).toBe('gemini-9-zinc');
  });

  it('updates open settings pages', async () => {
    serve(published);
    const changed = new Promise((resolve) => watchSettings(resolve));
    await updateModelCatalog();
    expect(await changed).toMatchObject({ model: 'gemini-9-lite' });
  });

  it('is fetched at most once an hour', async () => {
    serve(published);
    await Promise.all([updateModelCatalog(), updateModelCatalog()]);
    await updateModelCatalog();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    setSystemTime(new Date(Date.now() + HOUR));
    await updateModelCatalog();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('keeps the last good list when a later one is missing or broken', async () => {
    serve(published);
    await updateModelCatalog();

    const { 'gpt-9-luna': _, ...withoutOpenAI } = published;
    const broken: Array<[unknown, number?]> = [
      ['Not found', 404],
      [{}],
      [withoutOpenAI],
      [{ ...published, 'gemini-9-pro': { name: 'Gemini 9 Pro' } }],
      [
        {
          ...published,
          'gemini-9-pro': { ...published['gemini-9-pro'], thinking: { type: 'unknown' } },
        },
      ],
    ];
    for (const [body, status] of broken) {
      setSystemTime(new Date(Date.now() + HOUR));
      serve(body, status);
      await updateModelCatalog();
      await getSettings();
      expect(googleModels()).toEqual(['gemini-9-lite', 'gemini-9-pro']);
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1 + broken.length);
  });

  it('falls back to the list the build ships with', async () => {
    serve('Not found', 404);
    await updateModelCatalog();
    await getSettings();
    expect(googleModels()).toEqual(bundledGoogleModels);
  });

  it('drops the saved list when Yori itself updates', async () => {
    serve(published);
    await updateModelCatalog();

    const getManifest = spyOn(fakeBrowser.runtime, 'getManifest').mockReturnValue({
      manifest_version: 3,
      name: 'Yori',
      version: '2.0.0',
    });
    await getSettings();
    expect(googleModels()).toEqual(bundledGoogleModels);
    getManifest.mockRestore();
  });
});
