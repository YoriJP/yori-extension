import type { LangCode } from '@/lib/types';
import type { SpeakOptions } from './web-speech';

export const CHROME_TTS_SPEAK_MESSAGE = 'tts-speak';
export const CHROME_TTS_STOP_MESSAGE = 'tts-stop';

export interface ChromeTtsSpeakMessage {
  type: typeof CHROME_TTS_SPEAK_MESSAGE;
  text: string;
  lang: LangCode;
  rate: number;
  volume: number;
}

export interface ChromeTtsStopMessage {
  type: typeof CHROME_TTS_STOP_MESSAGE;
}

type ChromeTtsResponse = { ok: true } | { ok: false; error: string };

export async function speakWithChrome(options: SpeakOptions): Promise<void> {
  const { text, lang, rate = 1, volume = 100, onStart, onEnd, signal } = options;

  if (!isRuntimeMessagingAvailable()) {
    throw new Error('Chrome TTS messaging is unavailable');
  }

  await stopChromeSpeaking();

  if (signal?.aborted) {
    throw new Error('Aborted');
  }

  return new Promise((resolve, reject) => {
    const abort = () => {
      stopChromeSpeaking().catch(() => {});
      reject(new Error('Aborted'));
    };

    signal?.addEventListener('abort', abort, { once: true });

    const message: ChromeTtsSpeakMessage = {
      type: CHROME_TTS_SPEAK_MESSAGE,
      text,
      lang,
      rate,
      volume,
    };

    onStart?.();

    browser.runtime
      .sendMessage(message)
      .then((response: ChromeTtsResponse | undefined) => {
        signal?.removeEventListener('abort', abort);
        if (signal?.aborted) {
          reject(new Error('Aborted'));
          return;
        }
        if (!response?.ok) {
          reject(new Error(response?.error || 'Chrome TTS failed'));
          return;
        }
        onEnd?.();
        resolve();
      })
      .catch((err: unknown) => {
        signal?.removeEventListener('abort', abort);
        reject(err instanceof Error ? err : new Error('Chrome TTS failed'));
      });
  });
}

export async function stopChromeSpeaking(): Promise<void> {
  if (!isRuntimeMessagingAvailable()) return;

  const message: ChromeTtsStopMessage = { type: CHROME_TTS_STOP_MESSAGE };
  await browser.runtime.sendMessage(message).catch(() => {});
}

function isRuntimeMessagingAvailable(): boolean {
  return typeof browser !== 'undefined' && Boolean(browser.runtime?.sendMessage);
}
