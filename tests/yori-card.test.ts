import { afterEach, beforeEach, expect, it } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';
import { act, createElement } from 'react';
import type { Root } from 'react-dom/client';

import { savePopupDraft } from '../lib/popup-draft';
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

const READY: Partial<Settings> = {
  nativeLanguage: 'en',
  learningLanguage: 'ja',
  provider: 'google',
  apiKeys: { google: 'key' },
  autoTranslate: false,
};

async function openCard(settings: Partial<Settings> = {}, onReplace?: (text: string) => boolean) {
  await changeSettings({ ...READY, ...settings });
  const { TranslateCard } = await import('../entrypoints/content/overlay/TranslateCard');
  const card = createElement(TranslateCard, {
    initialText: DRAFT,
    initialMode: 'translate',
    onReplace,
    onClose: () => {
      timesClosed++;
    },
    onOpenSettings: () => {},
  });
  await act(async () => root.render(card));
  await changeSettings({});
}

const editor = () => container.querySelector('textarea') as HTMLTextAreaElement;

const press = (target: Element | undefined, type: string) =>
  act(async () => {
    const { Event } = window as unknown as { Event: typeof globalThis.Event };
    target?.dispatchEvent(new Event(type, { bubbles: true }));
  });

const button = (label: string) =>
  [...container.querySelectorAll('button')].find((element) =>
    [element.textContent, element.getAttribute('aria-label')].some((name) => name?.includes(label)),
  );

it('goes to setup instead of opening without an API key', async () => {
  await openCard({ apiKeys: {} });

  expect(timesClosed).toBe(1);
  expect(editor()).toBeNull();
});

it('neither sends nor loses a draft when settings change', async () => {
  await openCard();
  await changeSettings({ autoTranslate: true, nativeLanguage: 'fr' });
  await changeSettings({ provider: 'openai' });

  expect(page.sent).toHaveLength(0);
  expect(timesClosed).toBe(0);
  expect(editor().textContent).toBe(DRAFT);
});

it("doesn't repeat a word lookup when settings change", async () => {
  await openCard();
  Object.assign(editor(), { value: DRAFT, selectionStart: 0, selectionEnd: 2 });
  await press(editor(), 'mouseup');
  await press(button('Lookup'), 'click');
  await changeSettings({ nativeLanguage: 'fr' });

  expect(page.sent.map(({ text, context }) => [text, context])).toEqual([['まだ', DRAFT]]);
});

it('replaces the selected text and closes, or stays open to say it could not', async () => {
  const replaced: string[] = [];
  let isUnchanged = false;
  await openCard({ autoTranslate: true }, (text) => {
    if (isUnchanged) replaced.push(text);
    return isUnchanged;
  });
  await page.sent[0]?.answer('A draft I am not ready to send');

  await press(button('Replace'), 'click');
  expect(timesClosed).toBe(0);
  expect(container.querySelector('[role=alert]')?.textContent).toContain('couldn’t replace');

  isUnchanged = true;
  await press(button('Replace'), 'click');
  expect(replaced).toEqual(['A draft I am not ready to send']);
  expect(timesClosed).toBe(1);
});

it("doesn't offer to replace text that isn't editable", async () => {
  await openCard({ autoTranslate: true });
  await page.sent[0]?.answer('A draft I am not ready to send');

  expect(button('Copy')).toBeDefined();
  expect(button('Replace')).toBeUndefined();
});

it('reopens the popup card with its draft when settings changed inside it', async () => {
  await changeSettings(READY);
  await savePopupDraft(DRAFT);
  const { Popup } = await import('../entrypoints/popup/Popup');
  await act(async () => root.render(createElement(Popup)));
  await changeSettings({});
  const before = editor();
  expect(before.textContent).toBe(DRAFT);

  await press(button('Settings'), 'click');
  await press(button('Back'), 'click');
  await changeSettings({});
  expect(editor()).toBe(before);

  await press(button('Settings'), 'click');
  await changeSettings({ autoTranslate: true });
  await press(button('Back'), 'click');
  await changeSettings({});
  expect(editor()).not.toBe(before);
  expect(editor().textContent).toBe(DRAFT);
  expect(page.sent).toHaveLength(0);
});
