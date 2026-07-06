import type { LangCode } from '../types';
import { getLocale } from './locales';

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
  const matchingVoice = selectVoice(voices, locale);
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
        { once: true },
      );
    }

    speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisAvailable()) return;
  speechSynthesis.cancel();
  currentUtterance = null;
}

export function speakWithAbort(options: Omit<SpeakOptions, 'signal'>): AbortController {
  const controller = new AbortController();
  speak({ ...options, signal: controller.signal }).catch(() => {});
  return controller;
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

function selectVoice(
  voices: SpeechSynthesisVoice[],
  locale: string,
): SpeechSynthesisVoice | undefined {
  const language = locale.split('-')[0];
  const candidates = voices.filter((voice) => {
    if (!voice.lang) return false;
    const voiceLanguage = voice.lang.split('-')[0];
    return voice.lang === locale || voiceLanguage === language;
  });

  return candidates.sort((a, b) => scoreVoice(b, locale) - scoreVoice(a, locale))[0];
}

function scoreVoice(voice: SpeechSynthesisVoice, locale: string): number {
  const language = locale.split('-')[0];
  const voiceLanguage = voice.lang?.split('-')[0];
  const name = voice.name.toLowerCase();

  let score = 0;
  if (voice.lang === locale) score += 100;
  if (voiceLanguage === language) score += 50;
  if (!voice.localService) score += 20;
  if (voice.default) score += 10;
  if (name.includes('google')) score += 8;
  if (name.includes('natural') || name.includes('enhanced') || name.includes('premium')) score += 8;
  if (name.includes('siri') || name.includes('microsoft')) score += 4;
  return score;
}

function isSpeechSynthesisAvailable(): boolean {
  return typeof speechSynthesis !== 'undefined';
}
