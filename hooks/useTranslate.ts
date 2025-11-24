import { useState, useCallback, useRef } from 'react';
import { translate } from '@/lib/ai';
import type { LangCode, TranslateMode } from '@/lib/types';

interface UseTranslateOptions {
  onError?: (error: Error) => void;
}

interface UseTranslateReturn {
  result: string;
  isLoading: boolean;
  error: Error | null;
  sourceLang: LangCode | null;
  targetLang: LangCode | null;
  isWordMode: boolean;
  doTranslate: (
    text: string,
    mode: TranslateMode,
    sourceLang?: LangCode,
    targetLang?: LangCode
  ) => Promise<void>;
  abort: () => void;
  clear: () => void;
}

export function useTranslate(options: UseTranslateOptions = {}): UseTranslateReturn {
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [sourceLang, setSourceLang] = useState<LangCode | null>(null);
  const [targetLang, setTargetLang] = useState<LangCode | null>(null);
  const [isWordMode, setIsWordMode] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const clear = useCallback(() => {
    setResult('');
    setError(null);
    setSourceLang(null);
    setTargetLang(null);
    setIsWordMode(false);
  }, []);

  const doTranslate = useCallback(
    async (
      text: string,
      mode: TranslateMode,
      inputSourceLang?: LangCode,
      inputTargetLang?: LangCode
    ) => {
      abort();
      setResult('');
      setError(null);
      setIsLoading(true);

      abortControllerRef.current = new AbortController();

      try {
        const translateResult = await translate({
          text,
          mode,
          sourceLang: inputSourceLang,
          targetLang: inputTargetLang,
          signal: abortControllerRef.current.signal,
          onChunk: (chunk) => setResult((prev) => prev + chunk),
          onError: (err) => {
            setError(err);
            options.onError?.(err);
          },
        });

        setSourceLang(translateResult.sourceLang);
        setTargetLang(translateResult.targetLang);
        setIsWordMode(translateResult.isWordMode);
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError(err);
          options.onError?.(err);
        }
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [abort, options]
  );

  return {
    result,
    isLoading,
    error,
    sourceLang,
    targetLang,
    isWordMode,
    doTranslate,
    abort,
    clear,
  };
}
