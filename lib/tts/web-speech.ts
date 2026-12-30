import type { LangCode } from '../types';
import { getLocale } from './locales';
import { pickVoice } from './voices';

export interface SpeakOptions {
  text: string;
  lang: LangCode;
  rate?: number;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
  signal?: AbortSignal;
}

export async function speak(options: SpeakOptions): Promise<void> {
  const { text, lang, rate = 1, volume = 100, onStart, onEnd, signal } = options;

  if (!isSpeechSynthesisAvailable()) {
    throw new Error('Web Speech API is not supported in this environment');
  }
  if (signal?.aborted) {
    throw new Error('Aborted');
  }
  speechSynthesis.cancel();

  const locale = getLocale(lang);
  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = locale;
  utterance.rate = rate;
  utterance.volume = volume / 100;

  const voices = await getVoices();
  if (signal?.aborted) {
    throw new Error('Aborted');
  }
  const voice = pickVoice(voices, locale, ({ name, lang, localService }) => ({
    name,
    lang,
    isRemote: !localService,
  }));
  if (!voice) {
    throw new Error(`No on-device voice for ${locale}`);
  }
  utterance.voice = voice;

  return new Promise((resolve, reject) => {
    utterance.onstart = () => onStart?.();

    utterance.onend = () => {
      onEnd?.();
      resolve();
    };

    utterance.onerror = (event) => {
      if (event.error === 'canceled') {
        resolve();
      } else {
        reject(new Error(`Speech synthesis error: ${event.error}`));
      }
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          speechSynthesis.cancel();
          reject(new Error('Aborted'));
        },
        { once: true },
      );
    }

    speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisAvailable()) return;
  speechSynthesis.cancel();
}

async function getVoices(): Promise<SpeechSynthesisVoice[]> {
  const voices = speechSynthesis.getVoices();
  if (voices.length > 0) return voices;

  return new Promise((resolve) => {
    const timeoutId = setTimeout(() => {
      speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      resolve(speechSynthesis.getVoices());
    }, 300);

    const loadVoices = () => {
      clearTimeout(timeoutId);
      speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      resolve(speechSynthesis.getVoices());
    };

    speechSynthesis.addEventListener('voiceschanged', loadVoices, { once: true });
  });
}

function isSpeechSynthesisAvailable(): boolean {
  return typeof speechSynthesis !== 'undefined';
}
