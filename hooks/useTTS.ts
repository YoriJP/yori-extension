import { useState, useCallback, useRef } from 'react';
import { speakWithAbort, stopSpeaking } from '@/lib/tts';
import { getSettings } from '@/lib/storage';
import type { LangCode } from '@/lib/types';

interface UseTTSReturn {
  isSpeaking: boolean;
  speak: (text: string, lang: LangCode) => void;
  stop: () => void;
}

export function useTTS(): UseTTSReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const speak = useCallback(async (text: string, lang: LangCode) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }

    const settings = await getSettings();
    setIsSpeaking(true);

    abortRef.current = speakWithAbort({
      text,
      lang,
      rate: settings.ttsRate,
      volume: settings.ttsVolume,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        abortRef.current = null;
      },
    });
  }, []);

  const stop = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
    abortRef.current = null;
  }, []);

  return { isSpeaking, speak, stop };
}
