import { translate } from '@/lib/ai';
import { calculateTargetLang, detectLanguage, isSameLangFamily } from '@/lib/lang';
import type { LangCode, TranslateMode, TranslateResult } from '@/lib/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface UseTranslationOptions {
  initialText?: string;
  initialMode?: TranslateMode;
  nativeLang: LangCode;
  learningLang: LangCode;
  autoTranslate?: boolean;
}

export interface Translation {
  // Input
  text: string;
  setText: (text: string) => void;

  // Mode
  mode: TranslateMode;
  setMode: (mode: TranslateMode) => void;

  // Languages
  sourceLang: LangCode;
  targetLang: LangCode;
  setSourceLang: (lang: LangCode) => void;
  setTargetLang: (lang: LangCode) => void;
  swapLangs: () => void;

  // Actions
  translate: () => void;
  abort: () => void;
  reset: () => void;
  clearResults: () => void;

  // Results
  result: TranslateResult | null;
  partialResult: Partial<TranslateResult> | null;
  isLoading: boolean;
  error: Error | null;

  // Derived
  outputText: string;
  hasResult: boolean;
  isWordMode: boolean;
  isContextMode: boolean;
}

function getOutputText(result: TranslateResult | null): string {
  if (!result) return '';
  if ('translation' in result) return result.translation;
  if ('polishedText' in result) return result.polishedText;
  if ('meaning' in result) return result.meaning;
  return '';
}

export function useTranslation({
  initialText = '',
  initialMode = 'translate',
  nativeLang,
  learningLang,
  autoTranslate = true,
}: UseTranslationOptions): Translation {
  const [text, setTextState] = useState(initialText);
  const [mode, setModeState] = useState<TranslateMode>(initialMode);

  // Source language: auto-detected from text
  const [sourceLang, setSourceLangState] = useState<LangCode>(() => {
    if (initialText) {
      return detectLanguage(initialText);
    }
    return nativeLang;
  });

  // Target language override: null = auto-calculate, non-null = user's explicit choice
  const [targetLangOverride, setTargetLangOverride] = useState<LangCode | null>(null);

  const [result, setResult] = useState<TranslateResult | null>(null);
  const [partialResult, setPartialResult] = useState<Partial<TranslateResult> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [isWordMode, setIsWordMode] = useState(false);
  const [isContextMode, setIsContextMode] = useState(false);

  // Previous detected language for family change detection
  const prevDetectedRef = useRef<LangCode | null>(initialText ? detectLanguage(initialText) : null);
  // Request tracking
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  // Track if initial auto-translate has fired (from page selection)
  const hasAutoTranslatedRef = useRef(false);
  // Track previous mode for tab change detection
  const prevModeRef = useRef<TranslateMode>(initialMode);

  // This always uses the CURRENT settings, avoiding stale initialization
  const targetLang = useMemo(() => {
    // If user explicitly set a target, use it
    if (targetLangOverride !== null) {
      return targetLangOverride;
    }
    // Otherwise, calculate from current settings
    return calculateTargetLang(sourceLang, nativeLang, learningLang);
  }, [targetLangOverride, sourceLang, nativeLang, learningLang]);

  const outputText = useMemo(() => getOutputText(result), [result]);
  const hasResult = result !== null && outputText !== '';

  const doTranslate = useCallback(async () => {
    const trimmedText = text.trim();
    if (!trimmedText) {
      setResult(null);
      setPartialResult(null);
      return;
    }

    const requestId = ++requestIdRef.current;

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    setIsLoading(true);
    setError(null);
    setPartialResult(null);
    setResult(null);

    // Calculate actual target (in polish mode, target = source)
    const actualTarget = mode === 'polish' ? sourceLang : targetLang;

    try {
      const output = await translate({
        text: trimmedText,
        mode,
        sourceLang,
        targetLang: actualTarget,
        signal: abortControllerRef.current.signal,
        onPartialResult: (partial) => {
          if (requestId !== requestIdRef.current) return;
          setPartialResult(partial);
        },
      });

      if (requestId !== requestIdRef.current) return;

      setResult(output.result);
      setIsWordMode(output.isWordMode);
      setIsContextMode(output.isContextMode);
      setIsLoading(false);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      const error = err instanceof Error ? err : new Error(String(err));
      if (error.name !== 'AbortError') {
        setError(error);
        setIsLoading(false);
      }
    }
  }, [text, mode, sourceLang, targetLang]);

  const setText = useCallback((newText: string) => {
    setTextState(newText);

    if (!newText.trim()) {
      setResult(null);
      setPartialResult(null);
      return;
    }

    const detected = detectLanguage(newText);
    const prev = prevDetectedRef.current;
    prevDetectedRef.current = detected;

    // Only update sourceLang if the detected language actually changed
    // This prevents unnecessary re-renders and translation triggers on every keystroke
    if (detected !== sourceLang) {
      setSourceLangState(detected);
    }

    // Reset to auto-target if language family changed
    if (prev && !isSameLangFamily(detected, prev)) {
      setTargetLangOverride(null); // Back to auto-calculate
    }
  }, [sourceLang]);

  const setSourceLang = useCallback((lang: LangCode) => {
    setSourceLangState(lang);
    // Note: targetLang will auto-recalculate via useMemo if in auto mode
  }, []);

  const setTargetLang = useCallback((lang: LangCode) => {
    setTargetLangOverride(lang); // User took control
  }, []);

  const setMode = useCallback((newMode: TranslateMode) => {
    setModeState(newMode);
    // Clear results when mode changes
    setResult(null);
    setPartialResult(null);
    setError(null);
  }, []);

  const swapLangs = useCallback(() => {
    if (mode === 'polish' || !hasResult) return;

    const newSource = targetLang;
    const newTarget = sourceLang;
    const newText = outputText;

    setTextState(newText);
    setSourceLangState(newSource);
    setTargetLangOverride(newTarget); // Explicit choice after swap
    prevDetectedRef.current = detectLanguage(newText);

    // Clear old result
    setResult(null);
    setPartialResult(null);
  }, [mode, hasResult, sourceLang, targetLang, outputText]);

  const abort = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
  }, []);

  const clearResults = useCallback(() => {
    abortControllerRef.current?.abort();
    setResult(null);
    setPartialResult(null);
    setError(null);
    setIsLoading(false);
  }, []);

  const reset = useCallback(() => {
    abortControllerRef.current?.abort();
    setTextState('');
    setResult(null);
    setPartialResult(null);
    setError(null);
    setIsLoading(false);
    setSourceLangState(nativeLang);
    setTargetLangOverride(null); // Back to auto-calculate
    prevDetectedRef.current = null;
    hasAutoTranslatedRef.current = false;
  }, [nativeLang]);

  // Auto-translate on initial mount when text comes from page selection
  useEffect(() => {
    if (initialText && autoTranslate && !hasAutoTranslatedRef.current) {
      hasAutoTranslatedRef.current = true;
      doTranslate();
    }
    // Only run on mount - empty deps array intentional
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-translate when mode (tab) changes AND input text already exists
  useEffect(() => {
    if (!autoTranslate) return;

    const prevMode = prevModeRef.current;
    const currentMode = mode;

    // Only auto-translate if:
    // 1. Mode actually changed (tab switch)
    // 2. Text exists in input
    if (prevMode !== currentMode && text.trim()) {
      doTranslate();
    }

    // Update ref for next comparison
    prevModeRef.current = currentMode;
  }, [mode, text, autoTranslate, doTranslate]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    // Input
    text,
    setText,
    // Mode
    mode,
    setMode,
    // Languages
    sourceLang,
    targetLang, // This is now the computed effective target
    setSourceLang,
    setTargetLang,
    swapLangs,
    // Actions
    translate: doTranslate,
    abort,
    reset,
    clearResults,
    // Results
    result,
    partialResult,
    isLoading,
    error,
    // Derived
    outputText,
    hasResult,
    isWordMode,
    isContextMode,
  };
}
