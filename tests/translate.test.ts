import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { fakeBrowser } from '@webext-core/fake-browser';

import { translate } from '../lib/ai/translate';
import { type ApiKeys, setApiKeyStore, updateSettings } from '../lib/storage';

const realFetch = globalThis.fetch;
let request = '';

/** Stands in for the AI provider: records the request and streams back `reply`. */
function replyWith(reply: Record<string, unknown>) {
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    request = String(init?.body);
    const chunk = {
      candidates: [
        {
          content: { role: 'model', parts: [{ text: JSON.stringify(reply) }] },
          finishReason: 'STOP',
        },
      ],
    };
    return new Response(`data: ${JSON.stringify(chunk)}\r\n\r\n`, {
      headers: { 'content-type': 'text/event-stream' },
    });
  }) as typeof fetch;
}

const page = {
  surroundingText: '我的電話是秘密。「勉強」這個詞在日文裡是學習的意思。明天見。',
  sentence: '「勉強」這個詞在日文裡是學習的意思。',
};

beforeEach(async () => {
  fakeBrowser.reset();
  let keys: ApiKeys = {};
  setApiKeyStore({
    read: async () => keys,
    write: async (next) => {
      keys = next;
    },
  });
  await updateSettings({
    nativeLanguage: 'zh-Hant',
    learningLanguage: 'ja',
    provider: 'google',
    apiKeys: { google: 'key' },
    responseStyle: 'simple',
  });
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('translate with an unclear source language', () => {
  it('lets the AI correct the guess, and moves the target with it', async () => {
    replyWith({ sourceLang: 'ja', translation: '學習', pronunciation: 'べんきょう' });
    const partials: object[] = [];
    const output = await translate({
      text: '勉強',
      mode: 'translate',
      selectionContext: page,
      onPartialResult: (partial) => partials.push(partial),
    });

    expect(output.sourceLang).toBe('ja');
    expect(output.targetLang).toBe('zh-Hant');
    expect(output.result).toEqual({ translation: '學習', pronunciation: 'べんきょう' });
    expect(partials.some((partial) => 'sourceLang' in partial)).toBe(false);
  });

  it('sends the one sentence around the selection and nothing else from the page', async () => {
    replyWith({ sourceLang: 'ja', translation: '學習', pronunciation: 'べんきょう' });
    await translate({ text: '勉強', mode: 'translate', selectionContext: page });

    expect(request).toContain(page.sentence);
    expect(request).not.toContain('秘密');
  });

  it('checks a Latin word without sending anything from the page', async () => {
    replyWith({ sourceLang: 'fr', translation: '你好', pronunciation: 'bɔ̃ʒuʁ' });
    const sentence = 'フランス語の挨拶は bonjour です。';
    const output = await translate({
      text: 'bonjour',
      mode: 'translate',
      selectionContext: { surroundingText: sentence, sentence },
    });

    expect(output.sourceLang).toBe('fr');
    expect(output.targetLang).toBe('zh-Hant');
    expect(request).not.toContain('挨拶');
  });

  it('asks for explanations in the native language whatever the source turns out to be', async () => {
    await updateSettings({ responseStyle: 'educational' });
    replyWith({ sourceLang: 'ja', translation: '學習', pronunciation: 'べんきょう' });
    await translate({ text: '勉強', mode: 'translate', selectionContext: page });

    expect(request).toContain('Translate each example into Chinese (Traditional)');
    expect(request).toContain('Write them in Chinese (Traditional)');
    expect(request).not.toContain('Translate this word or phrase from');
  });

  it('keeps the guess when the AI names no known language', async () => {
    replyWith({ sourceLang: 'unknown', translation: '勉強', pronunciation: '' });
    const output = await translate({ text: '勉強', mode: 'translate', selectionContext: page });

    expect(output.sourceLang).toBe('zh-Hant');
    expect(output.targetLang).toBe('ja');
  });

  it("uses the card's languages when settings have changed since it opened", async () => {
    replyWith({ translation: 'Bonjour, comment allez-vous ?' });
    const output = await translate({
      text: 'Hello, how are you today?',
      mode: 'translate',
      userLangs: { nativeLanguage: 'en', learningLanguage: 'fr' },
    });

    expect(output.targetLang).toBe('fr');
  });

  it('keeps a target the user picked', async () => {
    replyWith({ sourceLang: 'ja', translation: 'study', pronunciation: '' });
    const output = await translate({
      text: '勉強',
      mode: 'translate',
      targetLang: 'en',
      selectionContext: page,
    });

    expect(output.sourceLang).toBe('ja');
    expect(output.targetLang).toBe('en');
  });
});

describe('translate with a clear source language', () => {
  it('sends nothing from the page', async () => {
    const sentence = '日文的気持ち是心情的意思。';
    const selectionContext = { surroundingText: sentence, sentence };

    replyWith({ translation: '心情', pronunciation: 'きもち' });
    const detected = await translate({ text: '気持ち', mode: 'translate', selectionContext });
    expect(detected.sourceLang).toBe('ja');
    expect(request).not.toContain(sentence);

    await translate({ text: '勉強', mode: 'translate', sourceLang: 'ja', selectionContext: page });
    expect(request).not.toContain(page.sentence);
  });

  it('sends nothing from the page when polishing', async () => {
    replyWith({ polishedText: '勉強' });
    await translate({ text: '勉強', mode: 'polish', selectionContext: page });
    expect(request).not.toContain(page.sentence);
  });
});
