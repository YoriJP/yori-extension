import { afterEach, beforeEach, expect, it } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';
import { act, createElement } from 'react';
import type { Root } from 'react-dom/client';

import { type ApiKeys, setApiKeyStore, updateSettings } from '../lib/storage';
import type { Settings } from '../lib/types';
import { fakePage } from './fake-page';

const DRAFT = 'まだ送りたくない下書き';

let page: ReturnType<typeof fakePage>;
let root: Root;
let container: HTMLElement;
let timesClosed = 0;

beforeEach(async () => {
  fakeBrowser.reset();
  fakeBrowser.runtime.sendMessage = async () => undefined;
  let apiKeys: ApiKeys = {};
  setApiKeyStore({
    read: async () => apiKeys,
    write: async (keys) => {
      apiKeys = keys;
    },
  });
  page = fakePage();
  timesClosed = 0;
  const { createRoot } = await import('react-dom/client');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.restore();
});

/** Saves settings and waits for them to travel through storage and back into the card. */
const changeSettings = (changes: Partial<Settings>) =>
  act(async () => {
    await updateSettings(changes);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

async function openCard(settings: Partial<Settings> = {}) {
  await changeSettings({
    nativeLanguage: 'en',
    learningLanguage: 'ja',
    provider: 'google',
    apiKeys: { google: 'key' },
    autoTranslate: false,
    ...settings,
  });
  const { YoriCard } = await import('../components/YoriCard');
  const onClose = () => {
    timesClosed++;
  };
  const card = createElement(YoriCard, {
    layout: 'page',
    initialText: DRAFT,
    onClose,
    onOpenSettings: () => {},
  });
  await act(async () => root.render(card));
  await changeSettings({});
}

const editor = () => container.querySelector('textarea') as HTMLTextAreaElement;

it('goes to setup instead of opening without an API key', async () => {
  await openCard({ apiKeys: {} });

  expect(timesClosed).toBe(1);
});

it('keeps the draft when the provider changes to one without an API key', async () => {
  await openCard();
  await changeSettings({ provider: 'openai' });
  await changeSettings({ provider: 'google' });

  expect(timesClosed).toBe(0);
  expect(editor().textContent).toBe(DRAFT);
});

it('closes a word lookup when settings change instead of sending its text again', async () => {
  await openCard();
  const textarea = editor();
  Object.assign(textarea, { value: DRAFT, selectionStart: 0, selectionEnd: 2 });
  const { Event } = window as unknown as { Event: typeof globalThis.Event };
  const press = (target: Element, type: string) =>
    act(async () => void target.dispatchEvent(new Event(type, { bubbles: true })));
  await press(textarea, 'mouseup');
  const lookup = [...container.querySelectorAll('button')].find((button) =>
    button.textContent?.includes('Lookup'),
  );
  await press(lookup as Element, 'click');
  expect(page.sent.map(({ text, context }) => [text, context])).toEqual([['まだ', DRAFT]]);

  await changeSettings({ nativeLanguage: 'fr' });
  await changeSettings({ nativeLanguage: 'en' });

  expect(page.sent).toHaveLength(1);
  expect(page.sent[0]?.aborted).toBe(true);
});
