import { afterEach, beforeEach, expect, it } from 'bun:test';
import { act, createElement } from 'react';
import type { Root } from 'react-dom/client';

import type { Translation, UseTranslationOptions } from '../hooks/useTranslation';
import { type Settings, defaultSettings } from '../lib/types';
import { type SentRequest, fakePage } from './fake-page';

let page: ReturnType<typeof fakePage>;
let sent: SentRequest[];
let card: Translation;
let root: Root;
let options: UseTranslationOptions;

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

beforeEach(async () => {
  page = fakePage();
  sent = page.sent;
  const { createRoot } = await import('react-dom/client');
  root = createRoot(document.createElement('div'));
  options = {
    initialText: '朝の京都は静けさに包まれている。',
    nativeLang: 'en',
    learningLang: 'ja',
    settings: { ...defaultSettings, nativeLanguage: 'en', learningLanguage: 'ja' },
  };
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.restore();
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

it('keeps the answer for switching modes back when the AI corrected the language', async () => {
  options.initialText = '勉強';
  await withSettings({ learningLanguage: 'ja' });
  await sent[0]?.answer('reluctantly', { sourceLang: 'zh-Hant', targetLang: 'en' });
  expect(card.sourceLang).toBe('zh-Hant');

  await act(async () => card.setMode('polish'));
  await act(async () => card.setMode('translate'));

  expect(card.outputText).toBe('reluctantly');
  expect(sent).toHaveLength(2);
});
