import { storage } from '@wxt-dev/storage';
import { Settings, defaultSettings } from './types';

const SETTINGS_KEY = 'local:settings';

export async function getSettings(): Promise<Settings> {
  const stored = await storage.getItem<Partial<Settings>>(SETTINGS_KEY);
  return { ...defaultSettings, ...stored };
}

export async function updateSettings(update: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const updated = { ...current, ...update };
  await storage.setItem(SETTINGS_KEY, updated);
  return updated;
}

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const settings = await getSettings();
  return settings[key];
}

export async function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K]
): Promise<void> {
  const settings = await getSettings();
  settings[key] = value;
  await storage.setItem(SETTINGS_KEY, settings);
}

export function watchSettings(callback: (settings: Settings) => void): () => void {
  return storage.watch<Partial<Settings>>(SETTINGS_KEY, (newValue) => {
    callback({ ...defaultSettings, ...newValue });
  });
}

export async function resetSettings(): Promise<void> {
  await storage.setItem(SETTINGS_KEY, defaultSettings);
}

export async function hasApiKey(provider: 'google' | 'openai'): Promise<boolean> {
  const settings = await getSettings();
  return provider === 'google' ? !!settings.googleApiKey : !!settings.openaiApiKey;
}
