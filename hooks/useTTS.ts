import { LocalizedError } from '@/lib/i18n';
import { getSettings } from '@/lib/storage';
import { speak as speakText, stopSpeaking } from '@/lib/tts';
import type { LangCode } from '@/lib/types';
import { useCallback, useEffect, useRef, useState } from 'react';

interface UseTTSReturn {
  isSpeaking: boolean;
  error: Error | null;
  speak: (text: string, lang: LangCode) => void;
  stop: () => void;
}

export function useTTS(): UseTTSReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const speak = useCallback(async (text: string, lang: LangCode) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsSpeaking(true);
    setError(null);

    try {
      const settings = await getSettings();
      if (controller.signal.aborted) return;
      await speakText({
        text,
        lang,
        rate: settings.ttsRate,
        volume: settings.ttsVolume,
        signal: controller.signal,
      });
    } catch (err) {
      if (!controller.signal.aborted) {
        console.warn('[Yori] Speech failed:', err instanceof Error ? err.message : err);
        setError(new LocalizedError('error.speechUnavailable'));
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setIsSpeaking(false);
      }
    }
  }, []);

  const stop = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
      stopSpeaking();
    }
    setIsSpeaking(false);
    setError(null);
  }, []);

  useEffect(
    () => () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
        stopSpeaking();
      }
    },
    [],
  );

  return { isSpeaking, error, speak, stop };
}
