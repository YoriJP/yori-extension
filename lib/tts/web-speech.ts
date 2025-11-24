import type { LangCode } from '../types';

const LANG_TO_LOCALE: Record<LangCode, string> = {
  'en': 'en-US',
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
  'ja': 'ja-JP',
  'ko': 'ko-KR',
  'fr': 'fr-FR',
  'de': 'de-DE',
  'es': 'es-ES',
  'it': 'it-IT',
  'pt': 'pt-BR',
  'ru': 'ru-RU',
  'ar': 'ar-SA',
  'hi': 'hi-IN',
  'th': 'th-TH',
  'vi': 'vi-VN',
  'id': 'id-ID',
  'ms': 'ms-MY',
  'nl': 'nl-NL',
  'pl': 'pl-PL',
  'tr': 'tr-TR',
  'uk': 'uk-UA',
  'cs': 'cs-CZ',
  'sv': 'sv-SE',
  'da': 'da-DK',
  'fi': 'fi-FI',
  'el': 'el-GR',
  'he': 'he-IL',
  'ro': 'ro-RO',
  'hu': 'hu-HU',
  'sk': 'sk-SK',
  'bg': 'bg-BG',
  'hr': 'hr-HR',
  'sl': 'sl-SI',
  'lt': 'lt-LT',
  'lv': 'lv-LV',
  'et': 'et-EE',
};

export interface SpeakOptions {
  text: string;
  lang: LangCode;
  rate?: number;
  volume?: number;
  onStart?: () => void;
  onEnd?: () => void;
  signal?: AbortSignal;
}

let currentUtterance: SpeechSynthesisUtterance | null = null;

export async function speak(options: SpeakOptions): Promise<void> {
  const { text, lang, rate = 1, volume = 100, onStart, onEnd, signal } = options;

  speechSynthesis.cancel();

  const locale = LANG_TO_LOCALE[lang] || 'en-US';
  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = locale;
  utterance.rate = rate;
  utterance.volume = volume / 100;

  const voices = speechSynthesis.getVoices();
  const matchingVoice = voices.find((v) => v.lang.startsWith(locale.split('-')[0]));
  if (matchingVoice) {
    utterance.voice = matchingVoice;
  }

  currentUtterance = utterance;

  return new Promise((resolve, reject) => {
    utterance.onstart = () => onStart?.();

    utterance.onend = () => {
      currentUtterance = null;
      onEnd?.();
      resolve();
    };

    utterance.onerror = (event) => {
      currentUtterance = null;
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
        { once: true }
      );
    }

    speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking(): void {
  speechSynthesis.cancel();
  currentUtterance = null;
}

export function speakWithAbort(options: Omit<SpeakOptions, 'signal'>): AbortController {
  const controller = new AbortController();
  speak({ ...options, signal: controller.signal }).catch(() => {});
  return controller;
}
