import { storage } from '@wxt-dev/storage';
import bundledModels from './ai/models.json';
import bundledProviders from './ai/providers.json';
import type { ModelConfig, ProviderConfig } from './types';
import { type Settings, defaultSettings } from './types';

const SETTINGS_KEY = 'local:settings';
const PROVIDERS = bundledProviders as Record<string, ProviderConfig>;
const MODELS = bundledModels as Record<string, ModelConfig>;

export const GET_SETTINGS_MESSAGE = 'get-settings';

/** What page contexts see instead of a saved API key; enough to tell whether one is set. */
const REDACTED_API_KEY = 'saved';

// Settings storage is restricted to extension pages and the background (see restrictSettingsAccess),
// so content scripts read a redacted copy through the background and can't write at all.
function isPageContext(): boolean {
  if (typeof location === 'undefined') return false;
  return location.protocol !== 'chrome-extension:' && location.protocol !== 'moz-extension:';
}

async function readSettings(): Promise<Settings> {
  const stored = await storage.getItem<Partial<Settings>>(SETTINGS_KEY);
  return normalizeSettings({ ...defaultSettings, ...(stored ?? {}) });
}

export async function getSettings(): Promise<Settings> {
  if (isPageContext()) {
    return browser.runtime.sendMessage({ type: GET_SETTINGS_MESSAGE });
  }
  return readSettings();
}

/** Settings as page contexts may see them. */
export async function getRedactedSettings(): Promise<Settings> {
  const settings = await readSettings();
  const apiKeys = Object.fromEntries(
    Object.entries(settings.apiKeys)
      .filter(([, key]) => Boolean(key))
      .map(([provider]) => [provider, REDACTED_API_KEY]),
  );
  return { ...settings, apiKeys };
}

export async function restrictSettingsAccess(): Promise<void> {
  // Not available in Firefox, where content scripts keep direct storage access.
  await browser.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
}

// Updates are read-modify-write, so queue them to keep concurrent calls from dropping each other's keys.
let pendingUpdate: Promise<unknown> = Promise.resolve();

export function updateSettings(update: Partial<Settings>): Promise<Settings> {
  if (isPageContext()) {
    return Promise.reject(
      new Error('Settings can only be changed from the Yori popup or options page'),
    );
  }

  const next = pendingUpdate.then(async () => {
    const current = await readSettings();
    const updated = normalizeSettings({ ...current, ...update });
    await storage.setItem(SETTINGS_KEY, updated);
    return updated;
  });
  pendingUpdate = next.catch(() => {});
  return next;
}

export function watchSettings(callback: (settings: Settings) => void): () => void {
  // Page contexts can't observe restricted storage; overlay cards read settings when they open.
  if (isPageContext()) return () => {};

  return storage.watch<Partial<Settings>>(SETTINGS_KEY, (newValue) => {
    callback(normalizeSettings({ ...defaultSettings, ...newValue }));
  });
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
