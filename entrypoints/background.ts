import { updateModelCatalog } from '@/lib/ai/catalog-update';
import { handleAiPort } from '@/lib/ai/server';
import { LOCALE_CHANGED_MESSAGE, type MessageKey, createTranslator } from '@/lib/i18n';
import {
  RAIL_CHANGED_MESSAGE,
  type RailShortcuts,
  handleRailMessage,
  watchRailPrefs,
} from '@/lib/rail';
import { readApiKeys, writeApiKeys } from '@/lib/secrets';
import {
  GET_SETTINGS_MESSAGE,
  bumpApiKeysRevision,
  getRedactedSettings,
  handleApiKeyMessage,
  migrateLegacyApiKeys,
  restrictSettingsAccess,
  setApiKeyStore,
  watchSettings,
} from '@/lib/storage';
import {
  CHROME_TTS_SPEAK_MESSAGE,
  CHROME_TTS_STOP_MESSAGE,
  type ChromeTtsSpeakMessage,
} from '@/lib/tts/chrome-tts';
import { getLocale } from '@/lib/tts/locales';
import type { InterfaceLocale } from '@/lib/types';

const MENU_TITLES: Record<string, MessageKey> = {
  'translate-selection': 'contextMenu.translate',
  'summarize-page': 'contextMenu.summarize',
};

let knownLocale: InterfaceLocale | null = null;

async function localizeMenus() {
  const { interfaceLocale } = await getRedactedSettings();
  const changed = knownLocale !== null && interfaceLocale !== knownLocale;
  knownLocale = interfaceLocale;

  const t = createTranslator(interfaceLocale);
  for (const [id, key] of Object.entries(MENU_TITLES)) {
    await browser.contextMenus.update(id, { title: t(key) }).catch(() => {});
  }

  // Page UI can't watch settings, and the rail and YouTube button stay mounted, so tell open tabs.
  if (!changed) return;
  for (const tab of await browser.tabs.query({})) {
    if (tab.id) browser.tabs.sendMessage(tab.id, { type: LOCALE_CHANGED_MESSAGE }).catch(() => {});
  }
}

type ChromeTtsEventType =
  | 'start'
  | 'end'
  | 'word'
  | 'sentence'
  | 'marker'
  | 'interrupted'
  | 'cancelled'
  | 'error'
  | 'pause'
  | 'resume';

interface ChromeTtsEvent {
  type: ChromeTtsEventType;
  errorMessage?: string;
}

interface ChromeTtsVoice {
  voiceName?: string;
  lang?: string;
  remote?: boolean;
  eventTypes?: ChromeTtsEventType[];
}

interface ChromeTtsOptions {
  enqueue?: boolean;
  lang?: string;
  pitch?: number;
  rate?: number;
  requiredEventTypes?: ChromeTtsEventType[];
  desiredEventTypes?: ChromeTtsEventType[];
  voiceName?: string;
  volume?: number;
  onEvent?: (event: ChromeTtsEvent) => void;
}

interface ChromeTtsApi {
  getVoices(callback: (voices: ChromeTtsVoice[]) => void): void;
  speak(text: string, options: ChromeTtsOptions, callback?: () => void): void;
  stop(): void;
}

interface ChromeGlobal {
  chrome?: {
    runtime?: {
      lastError?: {
        message?: string;
      };
    };
    tts?: ChromeTtsApi;
  };
}

export default defineBackground(() => {
  restrictSettingsAccess().catch((err) => {
    console.warn('[Yori] Failed to restrict storage access:', err);
  });

  // Key access waits for the migration so a key saved by an older version is never missed. A failed
  // migration fails key access too and is retried next time, so a later save can't drop the old key.
  let migration: Promise<void> | null = null;
  const ensureMigrated = () => {
    migration ??= migrateLegacyApiKeys({ read: readApiKeys, write: writeApiKeys }).catch((err) => {
      migration = null;
      throw err;
    });
    return migration;
  };
  ensureMigrated().catch((err) => console.warn('[Yori] Failed to migrate API keys:', err));
  setApiKeyStore({
    read: () => ensureMigrated().then(readApiKeys),
    write: async (keys) => {
      await ensureMigrated();
      await writeApiKeys(keys);
      await bumpApiKeysRevision();
    },
  });

  browser.runtime.onConnect.addListener(handleAiPort);

  // Every use of Yori connects or sends a message. Firefox's background never restarts on its own,
  // so checking only on start would leave it on an old list.
  updateModelCatalog();
  browser.runtime.onConnect.addListener(() => void updateModelCatalog());
  browser.runtime.onMessage.addListener(() => void updateModelCatalog());

  // Menus outlive the worker, so relabel them on start too: 'auto' follows the browser language.
  localizeMenus();
  watchSettings(() => localizeMenus());

  browser.runtime.onInstalled.addListener((details) => {
    const createMenus = () => {
      browser.contextMenus.create({
        id: 'translate-selection',
        title: 'Translate with Yori',
        contexts: ['selection'],
      });

      browser.contextMenus.create({
        id: 'summarize-page',
        title: 'Summarize this page with Yori',
        contexts: ['page'],
      });
    };

    browser.contextMenus.removeAll().then(createMenus, createMenus).then(localizeMenus);

    // Open options page on first install for onboarding
    if (details.reason === 'install') {
      browser.runtime.openOptionsPage();
    }
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'translate-selection' && tab?.id) {
      browser.tabs.sendMessage(tab.id, {
        type: 'translate-selection',
        text: info.selectionText,
      });
    }

    if (info.menuItemId === 'summarize-page' && tab?.id) {
      browser.tabs.sendMessage(tab.id, {
        type: 'summarize-page',
      });
    }
  });

  // Each command name is also the message the content script handles.
  const pageCommands = new Set([
    'translate-selection',
    'polish-selection',
    'summarize-page',
    'toggle-rail',
  ]);
  // Where Yori can't run, like the new tab page or browser settings, these open the popup instead
  // of doing nothing.
  const popupCommands = new Set(['translate-selection', 'polish-selection']);
  const toolbarAction = browser.action ?? browser.browserAction;
  browser.commands.onCommand.addListener(async (command, commandTab) => {
    if (!pageCommands.has(command)) return;
    const openPopup = () => {
      if (popupCommands.has(command)) toolbarAction.openPopup().catch(() => {});
    };
    // Firefox only opens the popup during the key press itself, so decide before awaiting anything.
    if (commandTab?.url && !/^(https?|file):/.test(commandTab.url)) {
      openPopup();
      return;
    }
    const tab = commandTab ?? (await browser.tabs.query({ active: true, currentWindow: true }))[0];
    if (!tab?.id) return;
    browser.tabs.sendMessage(tab.id, { type: command }).catch(openPopup);
  });

  watchRailPrefs(async () => {
    const tabs = await browser.tabs.query({});
    for (const tab of tabs) {
      if (tab.id) browser.tabs.sendMessage(tab.id, { type: RAIL_CHANGED_MESSAGE }).catch(() => {});
    }
  });

  browser.runtime.onMessage.addListener((message, sender) => {
    const apiKeyResponse = handleApiKeyMessage(message, sender);
    if (apiKeyResponse) return apiKeyResponse;

    const railResponse = handleRailMessage(message, sender, getRailShortcuts);
    if (railResponse) return railResponse;

    if (message.type === 'open-options-page') {
      browser.runtime.openOptionsPage();
    }

    if (message.type === GET_SETTINGS_MESSAGE) {
      return getRedactedSettings();
    }

    if (message.type === CHROME_TTS_SPEAK_MESSAGE) {
      return speakWithChromeTts(message);
    }

    if (message.type === CHROME_TTS_STOP_MESSAGE) {
      speakGeneration++;
      getChromeTtsApi()?.stop();
      return Promise.resolve({ ok: true });
    }
  });
});

async function getRailShortcuts(): Promise<RailShortcuts> {
  const commands = await browser.commands.getAll();
  const shortcutFor = (name: string) =>
    commands.find((command) => command.name === name)?.shortcut || undefined;
  return {
    summarize: shortcutFor('summarize-page'),
    translate: shortcutFor('translate-selection'),
  };
}

// Bumped by every stop so a speak still resolving its voice doesn't start after the user stopped it.
let speakGeneration = 0;

async function speakWithChromeTts(message: ChromeTtsSpeakMessage): Promise<
  | {
      ok: true;
    }
  | {
      ok: false;
      error: string;
    }
> {
  const tts = getChromeTtsApi();
  if (!tts) {
    return { ok: false, error: 'Chrome TTS API is unavailable' };
  }

  const generation = ++speakGeneration;
  const locale = getLocale(message.lang);
  const voice = await selectChromeVoice(tts, locale);
  if (generation !== speakGeneration) {
    return { ok: true };
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (response: { ok: true } | { ok: false; error: string }) => {
      if (settled) return;
      settled = true;
      resolve(response);
    };

    try {
      tts.speak(
        message.text,
        {
          enqueue: false,
          lang: locale,
          pitch: 1,
          rate: message.rate,
          volume: message.volume / 100,
          voiceName: voice?.voiceName,
          requiredEventTypes: ['end'],
          desiredEventTypes: ['start', 'end', 'interrupted', 'cancelled', 'error'],
          onEvent: (event) => {
            if (
              event.type === 'end' ||
              event.type === 'interrupted' ||
              event.type === 'cancelled'
            ) {
              finish({ ok: true });
            }

            if (event.type === 'error') {
              finish({ ok: false, error: event.errorMessage || 'Chrome TTS playback failed' });
            }
          },
        },
        () => {
          const lastError = getChromeRuntimeLastError();
          if (lastError) {
            finish({ ok: false, error: lastError });
          }
        },
      );
    } catch (err) {
      finish({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to start Chrome TTS',
      });
    }
  });
}

async function selectChromeVoice(
  tts: ChromeTtsApi,
  locale: string,
): Promise<ChromeTtsVoice | undefined> {
  const voices = await getChromeVoices(tts);
  const language = locale.split('-')[0];
  const candidates = voices.filter((voice) => {
    if (!voice.lang) return false;
    // A named voice overrides requiredEventTypes, and without 'end' the speak promise never settles.
    if (voice.eventTypes && !voice.eventTypes.includes('end')) return false;
    const voiceLanguage = voice.lang.split('-')[0];
    return voice.lang === locale || voiceLanguage === language;
  });

  return candidates.sort((a, b) => scoreChromeVoice(b, locale) - scoreChromeVoice(a, locale))[0];
}

function getChromeVoices(tts: ChromeTtsApi): Promise<ChromeTtsVoice[]> {
  return new Promise((resolve) => {
    tts.getVoices((voices) => resolve(voices));
  });
}

function scoreChromeVoice(voice: ChromeTtsVoice, locale: string): number {
  const language = locale.split('-')[0];
  const voiceLanguage = voice.lang?.split('-')[0];
  const name = voice.voiceName?.toLowerCase() || '';

  let score = 0;
  if (voice.lang === locale) score += 100;
  if (voiceLanguage === language) score += 50;
  if (voice.remote) score += 20;
  if (name.includes('google')) score += 8;
  if (name.includes('natural') || name.includes('enhanced') || name.includes('premium')) score += 8;
  if (name.includes('siri') || name.includes('microsoft')) score += 4;
  return score;
}

function getChromeTtsApi(): ChromeTtsApi | undefined {
  return (globalThis as ChromeGlobal).chrome?.tts;
}

function getChromeRuntimeLastError(): string | undefined {
  return (globalThis as ChromeGlobal).chrome?.runtime?.lastError?.message;
}
