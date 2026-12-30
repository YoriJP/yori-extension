import { afterEach, beforeEach, expect, it } from 'bun:test';
import { act, createElement } from 'react';
import type { Root } from 'react-dom/client';

import type { Translation, UseTranslationOptions } from '../hooks/useTranslation';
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

beforeEach(async () => {
  page = fakePage();
  sent = page.sent;
  const { createRoot } = await import('react-dom/client');
  root = createRoot(document.createElement('div'));
  options = {
    initialText: '朝の京都は静けさに包まれている。',
    nativeLang: 'en',
    learningLang: 'ja',
  };
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.restore();
});

it('translates the selected text once when the card opens', async () => {
  await render();
  await render();

  expect(sent.map((request) => request.text)).toEqual(['朝の京都は静けさに包まれている。']);
});

it('sends nothing until asked when automatic translation is off', async () => {
  await render({ autoTranslate: false });
  await act(async () => card.setText('まだ送りたくない下書き'));
  await act(async () => card.setTargetLang('fr'));
  expect(sent).toHaveLength(0);

  await act(async () => void card.translate());
  expect(sent.map((request) => request.text)).toEqual(['まだ送りたくない下書き']);
});

it('keeps the answer for switching modes back when the AI corrected the language', async () => {
  await render({ initialText: '勉強' });
  await sent[0]?.answer('reluctantly', { sourceLang: 'zh-Hant', targetLang: 'en' });
  expect(card.sourceLang).toBe('zh-Hant');

  await act(async () => card.setMode('polish'));
  await act(async () => card.setMode('translate'));

  expect(card.outputText).toBe('reluctantly');
  expect(sent).toHaveLength(2);
});
