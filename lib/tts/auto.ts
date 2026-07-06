import { speakWithChrome, stopChromeSpeaking } from './chrome-tts';
import { speak as speakWithBrowser, stopSpeaking as stopBrowserSpeaking } from './web-speech';
import type { SpeakOptions } from './web-speech';

export async function speak(options: SpeakOptions): Promise<void> {
  try {
    await speakWithChrome(options);
  } catch (err) {
    if (options.signal?.aborted) {
      throw err;
    }
    await speakWithBrowser(options);
  }
}

export function stopSpeaking(): void {
  stopChromeSpeaking().catch(() => {});
  stopBrowserSpeaking();
}

export function speakWithAbort(options: Omit<SpeakOptions, 'signal'>): AbortController {
  const controller = new AbortController();
  speak({ ...options, signal: controller.signal }).catch(() => {});
  return controller;
}

export type { SpeakOptions };
