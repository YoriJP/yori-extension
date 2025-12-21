import { useState, useCallback, useRef } from 'react';
import { translate } from '@/lib/ai';
import type {
  LangCode,
  TranslateMode,
  StructuredResult,
  ResponseStyle,
  TranslationFormality,
} from '@/lib/types';

interface UseTranslateOptions {
  onError?: (error: Error) => void;
}

interface UseTranslateReturn {
  result: StructuredResult | null;
  partialResult: Partial<StructuredResult> | null;
  isLoading: boolean;
  error: Error | null;
  sourceLang: LangCode | null;
  targetLang: LangCode | null;
  isWordMode: boolean;
  isContextMode: boolean;
  doTranslate: (
    text: string,
    mode: TranslateMode,
    sourceLang?: LangCode,
    targetLang?: LangCode,
    responseStyle?: ResponseStyle,
    formality?: TranslationFormality,
    context?: string,
    contextLang?: LangCode,
    explainInLang?: LangCode
  ) => Promise<void>;
  abort: () => void;
  clear: () => void;
}

export function useTranslate(options: UseTranslateOptions = {}): UseTranslateReturn {
  const [result, setResult] = useState<StructuredResult | null>(null);
  const [partialResult, setPartialResult] = useState<Partial<StructuredResult> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [sourceLang, setSourceLang] = useState<LangCode | null>(null);
  const [targetLang, setTargetLang] = useState<LangCode | null>(null);
  const [isWordMode, setIsWordMode] = useState(false);
  const [isContextMode, setIsContextMode] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  // Store options in a ref to prevent doTranslate from changing identity
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const abort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const clear = useCallback(() => {
    setResult(null);
    setPartialResult(null);
    setError(null);
    setSourceLang(null);
    setTargetLang(null);
    setIsWordMode(false);
    setIsContextMode(false);
  }, []);

  const doTranslate = useCallback(
    async (
      text: string,
      mode: TranslateMode,
      inputSourceLang?: LangCode,
      inputTargetLang?: LangCode,
      responseStyle?: ResponseStyle,
      formality?: TranslationFormality,
      context?: string,
      contextLang?: LangCode,
      explainInLang?: LangCode
    ) => {
      abort();
      setResult(null);
      setPartialResult(null);
      setError(null);
      setIsLoading(true);

      abortControllerRef.current = new AbortController();

      const thisRequestController = abortControllerRef.current;

      try {
        const translateResult = await translate({
          text,
          mode,
          sourceLang: inputSourceLang,
          targetLang: inputTargetLang,
          responseStyle,
          formality,
          context,
          contextLang,
          explainInLang,
          signal: thisRequestController.signal,
          onPartialResult: (partial) => setPartialResult(partial),
        });

        setResult(translateResult.result);
        setSourceLang(translateResult.sourceLang);
        setTargetLang(translateResult.targetLang);
        setIsWordMode(translateResult.isWordMode);
        setIsContextMode(translateResult.isContextMode);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        const errorMessage = String(error.message ?? '').toLowerCase();
        const isAbortError =
          error.name === 'AbortError' || errorMessage.includes('aborted');

        if (!isAbortError) {
          setError(error);
          optionsRef.current.onError?.(error);
        }
      } finally {
        const thisRequestIsStillActive = abortControllerRef.current === thisRequestController;
        if (thisRequestIsStillActive) {
          setIsLoading(false);
          abortControllerRef.current = null;
        }
      }
    },
    [abort]
  );

  return {
    result,
    partialResult,
    isLoading,
    error,
    sourceLang,
    targetLang,
    isWordMode,
    isContextMode,
    doTranslate,
    abort,
    clear,
  };
}
