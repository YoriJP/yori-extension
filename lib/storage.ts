import { storage } from '@wxt-dev/storage';
import bundledModels from './ai/models.json';
import bundledProviders from './ai/providers.json';
import type { ModelConfig, ProviderConfig } from './types';
import { type Settings, defaultSettings } from './types';

const SETTINGS_KEY = 'local:settings';
const PROVIDERS = bundledProviders as Record<string, ProviderConfig>;
const MODELS = bundledModels as Record<string, ModelConfig>;

export async function getSettings(): Promise<Settings> {
  const stored = await storage.getItem<Partial<Settings>>(SETTINGS_KEY);
  return normalizeSettings({ ...defaultSettings, ...(stored ?? {}) });
}

export async function updateSettings(update: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const updated = normalizeSettings({ ...current, ...update });
  await storage.setItem(SETTINGS_KEY, updated);
  return updated;
}

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const settings = await getSettings();
  return settings[key];
}

export async function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  const settings = await getSettings();
  settings[key] = value;
  await storage.setItem(SETTINGS_KEY, normalizeSettings(settings));
}

export function watchSettings(callback: (settings: Settings) => void): () => void {
  return storage.watch<Partial<Settings>>(SETTINGS_KEY, (newValue) => {
    callback(normalizeSettings({ ...defaultSettings, ...newValue }));
  });
}

export async function resetSettings(): Promise<void> {
  await storage.setItem(SETTINGS_KEY, defaultSettings);
}

export function normalizeSettings(settings: Settings): Settings {
  if (!PROVIDERS[settings.provider] && !settings.baseUrl) {
    return {
      ...settings,
      provider: defaultSettings.provider,
      model: defaultSettings.model,
    };
  }

  const providerModels = Object.entries(MODELS).filter(
    ([_, config]) => config.provider === settings.provider,
  );
  if (providerModels.length === 0) return settings;

  const hasKnownModel = providerModels.some(([modelId]) => modelId === settings.model);
  if (hasKnownModel) return settings;

  return {
    ...settings,
    model: providerModels[0]?.[0] ?? defaultSettings.model,
  };
}
