import { describe, expect, it } from 'bun:test';
import {
  DEFAULT_GOOGLE_MODEL,
  REQUIRED_GOOGLE_MODEL_IDS,
  isCuratedGoogleTextModelId,
} from '../lib/ai/google-model-policy';
import models from '../lib/ai/models.json';
import { REQUIRED_OPENAI_MODEL_IDS, isCuratedOpenAIModelId } from '../lib/ai/openai-model-policy';
import { getModelsForProvider } from '../lib/ai/providers';
import { normalizeSettings } from '../lib/storage';
import { defaultSettings } from '../lib/types';
import { parseDeprecatedGoogleModels } from '../scripts/google-models';

describe('model catalog', () => {
  it('defaults to a shipped Google model', () => {
    expect(defaultSettings.provider).toBe('google');
    expect(defaultSettings.model).toBe(DEFAULT_GOOGLE_MODEL);
    expect(models[defaultSettings.model as keyof typeof models]?.provider).toBe('google');
  });

  it('uses the default model first in the Google selector', () => {
    expect(getModelsForProvider('google')[0]?.id).toBe(DEFAULT_GOOGLE_MODEL);
  });

  it('ships the required current Gemini models', () => {
    for (const modelId of REQUIRED_GOOGLE_MODEL_IDS) {
      expect(models[modelId]?.provider).toBe('google');
    }
  });

  it('ships the required current OpenAI models', () => {
    for (const modelId of REQUIRED_OPENAI_MODEL_IDS) {
      expect(models[modelId]?.provider).toBe('openai');
      expect(isCuratedOpenAIModelId(modelId)).toBe(true);
    }
  });

  it('does not ship replaced, stale, or removed provider models', () => {
    expect(models).not.toHaveProperty('gemini-3.1-flash-lite');
    expect(models).not.toHaveProperty('gemini-3.5-flash');
    expect(models).not.toHaveProperty('gemini-3-pro');
    expect(models).not.toHaveProperty('gemini-3-pro-preview');
    expect(models).not.toHaveProperty('gemini-3-flash-preview');
    expect(models).not.toHaveProperty('gemini-2.5-flash');
    expect(models).not.toHaveProperty('gemini-2.5-flash-lite');
    expect(models).not.toHaveProperty('gemini-2.0-flash');
    expect(models).not.toHaveProperty('gpt-5.5');
    expect(models).not.toHaveProperty('gpt-5.4');
    expect(models).not.toHaveProperty('gpt-5.4-mini');
    expect(models).not.toHaveProperty('gpt-5.4-nano');
    expect(models).not.toHaveProperty('gpt-5.2');
    expect(models).not.toHaveProperty('gpt-5.1');
    expect(models).not.toHaveProperty('gpt-5-mini');
    expect(models).not.toHaveProperty('gpt-5-nano');
    expect(models).not.toHaveProperty('grok-4-1-fast');
  });

  it('ships only curated Google text model IDs', () => {
    const googleModelIds = Object.entries(models)
      .filter(([_, config]) => config.provider === 'google')
      .map(([modelId]) => modelId);

    expect(googleModelIds.length).toBeGreaterThan(0);
    for (const modelId of googleModelIds) {
      expect(isCuratedGoogleTextModelId(modelId)).toBe(true);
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
    ).toBe(REQUIRED_OPENAI_MODEL_IDS[0]);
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

  it('parses Google deprecation rows used by the refresh script', () => {
    const deprecatedModels = parseDeprecatedGoogleModels(`
      <tr class="row-gray">
        <td><code translate="no" dir="ltr">gemini-2.0-flash</code></td>
        <td>February 5, 2025</td>
        <td>June 1, 2026</td>
        <td><code translate="no" dir="ltr">gemini-3.5-flash</code></td>
      </tr>
      <tr>
        <td><code translate="no" dir="ltr">gemini-3.1-pro-preview</code></td>
        <td>February 19, 2026</td>
        <td>No shutdown date announced</td>
        <td></td>
      </tr>
      <tr>
        <td><code translate="no" dir="ltr">gemini-3-flash-preview</code></td>
        <td>December 17, 2025</td>
        <td>No shutdown date announced</td>
        <td><code translate="no" dir="ltr">gemini-3.5-flash</code></td>
      </tr>
    `);

    expect(deprecatedModels).toContainEqual(
      expect.objectContaining({
        id: 'gemini-2.0-flash',
        replacement: 'gemini-3.5-flash',
        isShutdown: true,
      }),
    );
    expect(deprecatedModels).toContainEqual(
      expect.objectContaining({
        id: 'gemini-3.1-pro-preview',
        replacement: undefined,
        isShutdown: false,
      }),
    );
    expect(deprecatedModels).toContainEqual(
      expect.objectContaining({
        id: 'gemini-3-flash-preview',
        replacement: 'gemini-3.5-flash',
      }),
    );
  });
});
