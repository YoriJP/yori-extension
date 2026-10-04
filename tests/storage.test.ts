import { beforeEach, describe, expect, it } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';

import {
  type ApiKeys,
  getRedactedSettings,
  getSettings,
  handleApiKeyMessage,
  migrateLegacyApiKeys,
  setApiKeyStore,
  updateSettings,
} from '../lib/storage';

let secretKeys: ApiKeys = {};
const memoryKeyStore = {
  read: async () => ({ ...secretKeys }),
  write: async (keys: ApiKeys) => {
    secretKeys = { ...keys };
  },
};

async function storedSettings() {
  const { settings } = await fakeBrowser.storage.local.get('settings');
  return settings as { apiKeys: ApiKeys };
}

beforeEach(() => {
  fakeBrowser.reset();
  secretKeys = {};
  setApiKeyStore(memoryKeyStore);
});

describe('API key storage', () => {
  it('keeps real keys out of storage.local', async () => {
    const updated = await updateSettings({ apiKeys: { google: 'secret-key' } });

    expect(updated.apiKeys).toEqual({ google: 'secret-key' });
    expect(secretKeys).toEqual({ google: 'secret-key' });
    expect((await storedSettings()).apiKeys).toEqual({ google: 'saved' });
    expect((await getSettings()).apiKeys).toEqual({ google: 'secret-key' });
    expect((await getRedactedSettings()).apiKeys).toEqual({ google: 'saved' });
  });

  it('keeps keys when other settings change', async () => {
    await updateSettings({ apiKeys: { google: 'secret-key' } });
    const updated = await updateSettings({ fontSize: 16 });

    expect(updated.apiKeys).toEqual({ google: 'secret-key' });
    expect((await storedSettings()).apiKeys).toEqual({ google: 'saved' });
  });

  it('moves keys saved by older versions into the key store', async () => {
    await fakeBrowser.storage.local.set({
      settings: { provider: 'openai', apiKeys: { openai: 'legacy-key' } },
    });

    await migrateLegacyApiKeys(memoryKeyStore);

    expect(secretKeys).toEqual({ openai: 'legacy-key' });
    expect((await storedSettings()).apiKeys).toEqual({ openai: 'saved' });
  });

  it('keeps a newer stored key over a legacy one', async () => {
    secretKeys = { openai: 'newer-key' };
    await fakeBrowser.storage.local.set({
      settings: { provider: 'openai', apiKeys: { openai: 'legacy-key', google: 'legacy-google' } },
    });

    await migrateLegacyApiKeys(memoryKeyStore);

    expect(secretKeys).toEqual({ openai: 'newer-key', google: 'legacy-google' });
  });

  it('only answers key requests from extension pages', async () => {
    secretKeys = { google: 'secret-key' };
    const extensionPage = {
      id: fakeBrowser.runtime.id,
      url: fakeBrowser.runtime.getURL('/popup.html'),
    };
    const webPage = { id: fakeBrowser.runtime.id, url: 'https://example.com/' };

    expect(await handleApiKeyMessage({ type: 'get-api-keys' }, extensionPage)).toEqual(secretKeys);
    expect(handleApiKeyMessage({ type: 'get-api-keys' }, webPage)).rejects.toThrow('Not allowed');
    expect(handleApiKeyMessage({ type: 'set-api-keys', apiKeys: {} }, webPage)).rejects.toThrow(
      'Not allowed',
    );
    expect(handleApiKeyMessage({ type: 'other' }, webPage)).toBeUndefined();
  });
});
