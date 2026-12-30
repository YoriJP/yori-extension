import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'bun:test';
import { parseHTML } from 'linkedom';
import { act, createElement } from 'react';
import type { Root } from 'react-dom/client';

import type { Translation, UseTranslationOptions } from '../hooks/useTranslation';
import type { AiRequest, AiResponse } from '../lib/ai/protocol';
import { type Settings, defaultSettings } from '../lib/types';

interface SentRequest {
  text: string;
  answer: (translation: string) => Promise<void>;
  aborted: boolean;
}

const globals = globalThis as Record<string, unknown>;
const originals = { window: globals.window, document: globals.document };
const originalConnect = browser.runtime.connect;

let sent: SentRequest[] = [];
let card: Translation;
let root: Root;
let options: UseTranslationOptions;

// Stands in for the background's end of the port, where text leaves the page.
function connect() {
  const listeners: ((message: AiResponse) => void)[] = [];
  let request: SentRequest | undefined;
  return {
    onMessage: {
      addListener: (listener: (message: AiResponse) => void) => listeners.push(listener),
    },
    onDisconnect: { addListener: () => {} },
    disconnect: () => {
      if (request) request.aborted = true;
    },
    postMessage: (message: AiRequest) => {
      if (message.type !== 'translate') return;
      request = {
        text: message.options.text,
        aborted: false,
        answer: (translation) =>
          act(async () => {
            const value = { result: { translation }, isWordMode: false, isContextMode: false };
            for (const listener of listeners) listener({ type: 'result', value });
          }),
      };
      sent.push(request);
    },
  };
}

function Card(props: UseTranslationOptions & { hook: (o: UseTranslationOptions) => Translation }) {
  const { hook: useHook, ...rest } = props;
  card = useHook(rest);
  return null;
}

async function render(changes: Partial<UseTranslationOptions> = {}) {
  options = { ...options, ...changes };
  const { useTranslation } = await import('../hooks/useTranslation');
  await act(async () => root.render(createElement(Card, { ...options, hook: useTranslation })));
}

/** Opens the card, or does what a change on the settings page does to one that's already open. */
function withSettings(changes: Partial<Settings> = {}) {
  const settings = { ...options.settings, ...changes };
  return render({
    settings,
    autoTranslate: settings.autoTranslate,
    nativeLang: settings.nativeLanguage,
    learningLang: settings.learningLanguage,
  });
}

beforeAll(() => {
  const { window, document } = parseHTML('<html><body></body></html>');
  Object.assign(globals, { window, document, IS_REACT_ACT_ENVIRONMENT: true });
  browser.runtime.connect = connect as unknown as typeof browser.runtime.connect;
});

afterAll(() => {
  browser.runtime.connect = originalConnect;
  Object.assign(globals, originals);
});

beforeEach(async () => {
  const { createRoot } = await import('react-dom/client');
  root = createRoot(document.createElement('div'));
  sent = [];
  options = {
    initialText: '朝の京都は静けさに包まれている。',
    nativeLang: 'en',
    learningLang: 'ja',
    settings: { ...defaultSettings, nativeLanguage: 'en', learningLanguage: 'ja' },
  };
});

afterEach(async () => {
  await act(async () => root.unmount());
});

it('translates the selected text once when the card opens', async () => {
  await render({ isReady: false });
  expect(sent).toHaveLength(0);

  await render({ isReady: true });
  await withSettings({ theme: 'dark' });

  expect(sent.map((request) => request.text)).toEqual(['朝の京都は静けさに包まれている。']);
});

it('never sends a draft because automatic translation was turned on', async () => {
  await withSettings({ autoTranslate: false });
  await act(async () => card.setText('まだ送りたくない下書き'));
  await withSettings({ autoTranslate: true });

  expect(sent).toHaveLength(0);
});

it('never sends text for a language picked before automatic translation was turned on', async () => {
  await withSettings({ autoTranslate: false });
  await act(async () => card.setTargetLang('fr'));
  await withSettings({ autoTranslate: true });
  expect(sent).toHaveLength(0);

  await act(async () => card.setTargetLang('de'));
  expect(sent).toHaveLength(1);
});

it('never sends a draft typed after clearing the card', async () => {
  await withSettings();
  await act(async () => card.reset());
  await act(async () => card.setText('まだ送りたくない下書き'));
  await withSettings({ nativeLanguage: 'fr' });

  expect(sent).toHaveLength(1);
});

it('drops an answer made with other settings without asking for a new one', async () => {
  await withSettings();
  await sent[0]?.answer('Mornings in Kyoto are quiet.');
  expect(card.outputText).toBe('Mornings in Kyoto are quiet.');

  await withSettings({ theme: 'dark', ttsRate: 1.5 });
  expect(card.outputText).toBe('Mornings in Kyoto are quiet.');

  await withSettings({ nativeLanguage: 'fr' });
  expect(card.hasResult).toBe(false);
  expect(sent).toHaveLength(1);
});

it('cancels a request that is running when the model changes', async () => {
  await withSettings();
  await withSettings({ model: 'another-model' });

  expect(sent[0]?.aborted).toBe(true);
  expect(card.isLoading).toBe(false);
  expect(sent).toHaveLength(1);
});
