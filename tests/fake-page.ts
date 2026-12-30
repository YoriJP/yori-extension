import { parseHTML } from 'linkedom';
import { act } from 'react';

import type { AiRequest, AiResponse } from '../lib/ai/protocol';
import type { LangCode } from '../lib/types';

type TranslateRequest = Extract<AiRequest, { type: 'translate' }>['options'];

export interface SentRequest extends TranslateRequest {
  /** `langs` are what the background settled on. */
  answer: (
    translation: string,
    langs?: { sourceLang: LangCode; targetLang: LangCode },
  ) => Promise<void>;
  aborted: boolean;
}

/** A document to render into, and the background's end of the AI port, where text leaves the page. */
export function fakePage() {
  const globals = globalThis as Record<string, unknown>;
  const { window } = parseHTML('<html><body></body></html>');
  // linkedom has no layout, language, or color scheme of its own.
  const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.assign(window, { matchMedia, getComputedStyle: () => ({}) });
  const { document, Element, HTMLTextAreaElement } = window;
  // linkedom has no layout or language of its own.
  Object.assign(window, { getComputedStyle: () => ({}) });
  const replacements = {
    window,
    document,
    Element,
    HTMLTextAreaElement,
    DOMRect: class {},
    navigator: { language: 'en-US', userAgent: '' },
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const originals = Object.fromEntries(
    Object.keys(replacements).map((name) => [name, globals[name]]),
  );
  Object.assign(globals, replacements);

  const originalConnect = browser.runtime.connect;
  const sent: SentRequest[] = [];

  const connect = () => {
    const listeners: ((message: AiResponse) => void)[] = [];
    let request: SentRequest | undefined;
    let isAnswered = false;
    return {
      onMessage: {
        addListener: (listener: (message: AiResponse) => void) => listeners.push(listener),
      },
      onDisconnect: { addListener: () => {} },
      disconnect: () => {
        if (request && !isAnswered) request.aborted = true;
      },
      postMessage: (message: AiRequest) => {
        if (message.type !== 'translate') return;
        request = {
          ...message.options,
          aborted: false,
          answer: async (translation, langs = { sourceLang: 'ja', targetLang: 'en' }) => {
            isAnswered = true;
            const value = {
              result: { translation },
              ...langs,
              isWordMode: false,
              isContextMode: false,
            };
            await act(async () => {
              for (const listener of listeners) listener({ type: 'result', value });
            });
          },
        };
        sent.push(request);
      },
    };
  };
  browser.runtime.connect = connect as unknown as typeof browser.runtime.connect;

  return {
    sent,
    restore: () => {
      browser.runtime.connect = originalConnect;
      Object.assign(globals, originals);
    },
  };
}
