import { storage } from '@wxt-dev/storage';
import { MODEL_CATALOG_KEY, getModelCatalog, loadModelCatalog } from './ai/catalog';
import bundledProviders from './ai/providers.json';
import type { ProviderConfig } from './types';
import { type Settings, defaultSettings } from './types';

const SETTINGS_KEY = 'local:settings';
// Changing a key keeps its "saved" marker, so other open views watch this to reload keys.
const API_KEYS_REVISION_KEY = 'local:apiKeysRevision';
const PROVIDERS = bundledProviders as Record<string, ProviderConfig>;

export const GET_SETTINGS_MESSAGE = 'get-settings';
export const SETTINGS_CHANGED_MESSAGE = 'settings-changed';
export const GET_API_KEYS_MESSAGE = 'get-api-keys';
export const SET_API_KEYS_MESSAGE = 'set-api-keys';

/** What page contexts and storage.local hold instead of an API key; enough to tell one is set. */
const REDACTED_API_KEY = 'saved';

export type ApiKeys = Record<string, string>;

/** Where real API keys live. Only the background touches it directly; extension pages go through messages. */
export interface ApiKeyStore {
  read(): Promise<ApiKeys>;
  write(keys: ApiKeys): Promise<void>;
}

let apiKeyStore: ApiKeyStore = {
  read: () => browser.runtime.sendMessage({ type: GET_API_KEYS_MESSAGE }),
  write: (apiKeys) => browser.runtime.sendMessage({ type: SET_API_KEYS_MESSAGE, apiKeys }),
};

export function setApiKeyStore(store: ApiKeyStore): void {
  apiKeyStore = store;
}

// storage.local only ever holds redacted keys (see ApiKeyStore). On Chrome it is also restricted to
// extension pages and the background (see restrictSettingsAccess); content scripts read settings
// through the background and can't write at all.
function isPageContext(): boolean {
  if (typeof location === 'undefined') return false;
  return location.protocol !== 'chrome-extension:' && location.protocol !== 'moz-extension:';
}

function redactApiKeys(apiKeys: ApiKeys | undefined): ApiKeys {
  return Object.fromEntries(
    Object.entries(apiKeys ?? {})
      .filter(([, key]) => Boolean(key))
      .map(([provider]) => [provider, REDACTED_API_KEY]),
  );
}

async function readStoredSettings(): Promise<Settings> {
  const [stored] = await Promise.all([
    storage.getItem<Partial<Settings>>(SETTINGS_KEY),
    loadModelCatalog(),
  ]);
  const model = firstModel(defaultSettings.provider);
  return normalizeSettings({ ...defaultSettings, model, ...(stored ?? {}) });
}

async function readSettings(): Promise<Settings> {
  const [stored, apiKeys] = await Promise.all([readStoredSettings(), apiKeyStore.read()]);
  return { ...stored, apiKeys };
}

export async function getSettings(): Promise<Settings> {
  if (isPageContext()) {
    return browser.runtime.sendMessage({ type: GET_SETTINGS_MESSAGE });
  }
  return readSettings();
}

/** Settings as page contexts may see them. */
export async function getRedactedSettings(): Promise<Settings> {
  const settings = await readStoredSettings();
  return { ...settings, apiKeys: redactApiKeys(settings.apiKeys) };
}

export async function restrictSettingsAccess(): Promise<void> {
  // Not available in Firefox, where content scripts keep direct storage access.
  await browser.storage.local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
}

/** Moves keys saved by older versions, which kept them in storage.local, into the key store. */
export async function migrateLegacyApiKeys(store: ApiKeyStore): Promise<void> {
  const stored = await storage.getItem<Partial<Settings>>(SETTINGS_KEY);
  const legacyKeys = Object.entries(stored?.apiKeys ?? {}).filter(
    ([, key]) => key && key !== REDACTED_API_KEY,
  );
  if (!stored || legacyKeys.length === 0) return;

  // Keys already in the store are newer, e.g. if an earlier run stopped before redacting storage.local.
  await store.write({ ...Object.fromEntries(legacyKeys), ...(await store.read()) });
  await storage.setItem(SETTINGS_KEY, { ...stored, apiKeys: redactApiKeys(stored.apiKeys) });
}

export async function bumpApiKeysRevision(): Promise<void> {
  await storage.setItem(API_KEYS_REVISION_KEY, Date.now());
}

interface MessageSender {
  id?: string;
  url?: string;
}

export function isFromExtensionPage(sender: MessageSender): boolean {
  return sender.id === browser.runtime.id && !!sender.url?.startsWith(browser.runtime.getURL('/'));
}

/** Answers API key requests in the background. Only extension pages may read or write keys. */
export function handleApiKeyMessage(
  message: { type?: unknown; apiKeys?: unknown },
  sender: MessageSender,
): Promise<unknown> | undefined {
  if (message.type !== GET_API_KEYS_MESSAGE && message.type !== SET_API_KEYS_MESSAGE) return;

  if (!isFromExtensionPage(sender)) return Promise.reject(new Error('Not allowed'));

  if (message.type === GET_API_KEYS_MESSAGE) return apiKeyStore.read();
  if (!isApiKeys(message.apiKeys)) return Promise.reject(new Error('Invalid API keys'));
  return apiKeyStore.write(message.apiKeys);
}

function isApiKeys(value: unknown): value is ApiKeys {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((key) => typeof key === 'string')
  );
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
    const { apiKeys: updatedKeys, ...rest } = update;
    const apiKeys = updatedKeys
      ? Object.fromEntries(Object.entries(updatedKeys).filter(([, key]) => Boolean(key)))
      : await apiKeyStore.read();
    if (updatedKeys) await apiKeyStore.write(apiKeys);

    const current = await readStoredSettings();
    const stored = normalizeSettings({ ...current, ...rest, apiKeys: redactApiKeys(apiKeys) });
    await storage.setItem(SETTINGS_KEY, stored);
    return { ...stored, apiKeys };
  });
  pendingUpdate = next.catch(() => {});
  return next;
}

export function watchSettings(callback: (settings: Settings) => void): () => void {
  // Page contexts can't observe restricted storage, so the background sends them a redacted copy.
  if (isPageContext()) {
    const onMessage = (message: { type?: unknown; settings?: unknown }) => {
      if (message.type === SETTINGS_CHANGED_MESSAGE) callback(message.settings as Settings);
    };
    browser.runtime.onMessage.addListener(onMessage);
    return () => browser.runtime.onMessage.removeListener(onMessage);
  }

  const reload = () => {
    readSettings().then(callback, () => {});
  };
  const unwatchSettings = storage.watch(SETTINGS_KEY, reload);
  const unwatchKeys = storage.watch(API_KEYS_REVISION_KEY, reload);
  const unwatchModels = storage.watch(MODEL_CATALOG_KEY, reload);
  return () => {
    unwatchSettings();
    unwatchKeys();
    unwatchModels();
  };
}

export function normalizeSettings(settings: Settings): Settings {
  const provider =
    PROVIDERS[settings.provider] || settings.baseUrl ? settings.provider : defaultSettings.provider;

  const models = Object.entries(getModelCatalog()).filter(
    ([_, config]) => config.provider === provider,
  );
  if (models.length === 0 || models.some(([modelId]) => modelId === settings.model)) {
    return { ...settings, provider };
  }

  const heir = models.find(([_, config]) => Object.hasOwn(config.replaces ?? {}, settings.model));
  return { ...settings, provider, model: heir?.[0] ?? firstModel(provider) };
}

function firstModel(provider: string): string {
  const first = Object.entries(getModelCatalog()).find(
    ([_, config]) => config.provider === provider,
  );
  return first?.[0] ?? defaultSettings.model;
}
