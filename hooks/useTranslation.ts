import { translate } from '@/lib/ai';
import { calculateTargetLang, detectLanguage, isSameLangFamily } from '@/lib/lang';
import type {
  LangCode,
  SelectionContext,
  Settings,
  TranslateMode,
  TranslateResult,
} from '@/lib/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface UseTranslationOptions {
  initialText?: string;
  /** Where `initialText` was selected. Dropped once the text changes. */
  initialContext?: SelectionContext;
  initialMode?: TranslateMode;
  nativeLang: LangCode;
  learningLang: LangCode;
  autoTranslate?: boolean;
  isReady?: boolean;
  /** Translate `initialText` right away. Off when it's a restored draft. */
  translateOnOpen?: boolean;
  settings: Settings;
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
  /** Nothing is showing or on its way, so the next step is the user's. */
  isIdle: boolean;
  isWordMode: boolean;
  isContextMode: boolean;
}

type FinishedTranslation = Awaited<ReturnType<typeof translate>>;

function getOutputText(result: TranslateResult | null): string {
  if (!result) return '';
  if ('translation' in result) return result.translation;
  if ('polishedText' in result) return result.polishedText;
  if ('meaning' in result) return result.meaning;
  return '';
}

/** The settings that shape an answer, as one comparable value. */
export function getAnswerSettings(settings: Settings): string {
  return JSON.stringify([
    settings.nativeLanguage,
    settings.learningLanguage,
    settings.provider,
    settings.model,
    settings.baseUrl,
    settings.thinkingLevel,
    settings.responseStyle,
    settings.translationFormality,
  ]);
}

function getRequestKey(mode: TranslateMode, sourceLang: LangCode, targetLang: LangCode): string {
  return [mode, sourceLang, targetLang].join('|');
}

export function useTranslation({
  initialText = '',
  initialContext,
  initialMode = 'translate',
  nativeLang,
  learningLang,
  autoTranslate = true,
  isReady = true,
  translateOnOpen = true,
  settings,
}: UseTranslationOptions): Translation {
  const [text, setTextState] = useState(initialText);
  const [mode, setModeState] = useState<TranslateMode>(initialMode);

  // Source language override: null = auto-detect, non-null = user's explicit choice.
  // Detection follows the current settings, which load after the first render.
  const [sourceLangOverride, setSourceLangOverride] = useState<LangCode | null>(null);
  const [selectionContext, setSelectionContext] = useState(initialContext);
  const detectedLang = useMemo(
    () =>
      text.trim() ? detectLanguage(text, [nativeLang, learningLang], selectionContext) : nativeLang,
    [text, nativeLang, learningLang, selectionContext],
  );
  // What the AI found the text to be, when detection could only guess.
  const [identifiedLang, setIdentifiedLang] = useState<LangCode | null>(null);
  const sourceLang = sourceLangOverride ?? identifiedLang ?? detectedLang;

  // Target language override: null = auto-calculate, non-null = user's explicit choice
  const [targetLangOverride, setTargetLangOverride] = useState<LangCode | null>(null);

  const [result, setResult] = useState<TranslateResult | null>(null);
  const [partialResult, setPartialResult] = useState<Partial<TranslateResult> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [isWordMode, setIsWordMode] = useState(false);
  const [isContextMode, setIsContextMode] = useState(false);

  // Request tracking
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  // Finished results for the current text, so switching modes back doesn't pay for them again.
  const finishedRef = useRef(new Map<string, FinishedTranslation>());
  // Whether the opening text gets translated is decided once, when settings first load.
  const [hasDecidedOpening, setHasDecidedOpening] = useState(false);
  const translatesOnOpen = !!initialText.trim() && translateOnOpen && autoTranslate;
  // Track previous mode for tab change detection
  const prevModeRef = useRef<TranslateMode>(initialMode);
  // Track user-initiated language changes from dropdowns
  const [manualLangChangeVersion, setManualLangChangeVersion] = useState(0);
  const handledLangChangeVersionRef = useRef(0);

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

  // Invalidate the in-flight request so its late partials and result are dropped.
  const cancelInFlight = useCallback(() => {
    requestIdRef.current++;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
  }, []);

  // In translate mode, only pass a target when the user picked one. Otherwise translate() derives it
  // from the saved settings.
  const requestTarget = mode === 'polish' ? sourceLang : (targetLangOverride ?? undefined);
  const requestKey = getRequestKey(mode, sourceLang, mode === 'polish' ? sourceLang : targetLang);

  const showFinished = useCallback((output: FinishedTranslation) => {
    setResult(output.result);
    setIsWordMode(output.isWordMode);
    setIsContextMode(output.isContextMode);
  }, []);

  const doTranslate = useCallback(async () => {
    if (!isReady) return;

    const trimmedText = text.trim();
    if (!trimmedText) {
      cancelInFlight();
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

    try {
      const output = await translate({
        text: trimmedText,
        mode,
        // Left out unless the user picked it, so the AI can correct a guess, on a retry too.
        sourceLang: sourceLangOverride ?? undefined,
        selectionContext,
        targetLang: requestTarget,
        signal: abortControllerRef.current.signal,
        onPartialResult: (partial) => {
          if (requestId !== requestIdRef.current) return;
          setPartialResult(partial);
        },
      });

      if (requestId !== requestIdRef.current) return;

      // The AI may have corrected the language, so file the answer under what the card will now show.
      const finishedKey =
        mode === 'polish' ? requestKey : getRequestKey(mode, output.sourceLang, output.targetLang);
      finishedRef.current.set(finishedKey, output);
      showFinished(output);
      if (mode === 'translate' && sourceLangOverride === null) {
        setIdentifiedLang(output.sourceLang);
      }
      setIsLoading(false);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      const error = err instanceof Error ? err : new Error(String(err));
      if (error.name !== 'AbortError') {
        setError(error);
        setIsLoading(false);
      }
    }
  }, [
    isReady,
    text,
    mode,
    sourceLangOverride,
    selectionContext,
    requestTarget,
    requestKey,
    showFinished,
    cancelInFlight,
  ]);

  const setText = useCallback(
    (newText: string) => {
      if (newText === text) return;
      setTextState(newText);
      setSelectionContext(undefined);
      setIdentifiedLang(null);

      // Whatever is showing or on its way belongs to the old text.
      cancelInFlight();
      finishedRef.current.clear();
      setResult(null);
      setPartialResult(null);
      setError(null);
      if (!newText.trim()) return;

      setSourceLangOverride(null); // Back to auto-detect

      // Reset to auto-target if language family changed
      const detected = detectLanguage(newText, [nativeLang, learningLang]);
      if (!isSameLangFamily(detected, identifiedLang ?? detectedLang)) {
        setTargetLangOverride(null); // Back to auto-calculate
      }
    },
    [text, nativeLang, learningLang, identifiedLang, detectedLang, cancelInFlight],
  );

  const setSourceLang = useCallback(
    (lang: LangCode) => {
      if (lang === sourceLang) return;
      setSourceLangOverride(lang);
      setManualLangChangeVersion((v) => v + 1);

      // Avoid showing stale output with mismatched language labels.
      if (!autoTranslate) {
        cancelInFlight();
        setResult(null);
        setPartialResult(null);
        setError(null);
      }
      // Note: targetLang will auto-recalculate via useMemo if in auto mode
    },
    [sourceLang, autoTranslate, cancelInFlight],
  );

  const setTargetLang = useCallback(
    (lang: LangCode) => {
      if (targetLangOverride === lang) return;
      setTargetLangOverride(lang); // User took control
      setManualLangChangeVersion((v) => v + 1);

      // Avoid showing stale output with mismatched language labels.
      if (!autoTranslate) {
        cancelInFlight();
        setResult(null);
        setPartialResult(null);
        setError(null);
      }
    },
    [targetLangOverride, autoTranslate, cancelInFlight],
  );

  const setMode = useCallback(
    (newMode: TranslateMode) => {
      if (newMode === mode) return;
      cancelInFlight();
      setModeState(newMode);
      // Clear results when mode changes
      setResult(null);
      setPartialResult(null);
      setError(null);
    },
    [mode, cancelInFlight],
  );

  const swapLangs = useCallback(() => {
    if (mode === 'polish' || !hasResult) return;

    const newSource = targetLang;
    const newTarget = sourceLang;
    const newText = outputText;

    setTextState(newText);
    setSelectionContext(undefined);
    setIdentifiedLang(null);
    setSourceLangOverride(newSource);
    setTargetLangOverride(newTarget); // Explicit choice after swap

    // Clear old result
    finishedRef.current.clear();
    setResult(null);
    setPartialResult(null);
  }, [mode, hasResult, sourceLang, targetLang, outputText]);

  const clearResults = useCallback(() => {
    cancelInFlight();
    setResult(null);
    setPartialResult(null);
    setError(null);
  }, [cancelInFlight]);

  const reset = useCallback(() => {
    cancelInFlight();
    finishedRef.current.clear();
    setTextState('');
    setSelectionContext(undefined);
    setIdentifiedLang(null);
    setResult(null);
    setPartialResult(null);
    setError(null);
    setSourceLangOverride(null); // Back to auto-detect
    setTargetLangOverride(null); // Back to auto-calculate
  }, [cancelInFlight]);

  // An answer made with other settings no longer matches the card. Changing settings never sends text.
  const answerSettings = getAnswerSettings(settings);
  const answerSettingsRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isReady) return;
    const previous = answerSettingsRef.current;
    answerSettingsRef.current = answerSettings;
    if (previous === null || previous === answerSettings) return;
    finishedRef.current.clear();
    clearResults();
  }, [isReady, answerSettings, clearResults]);

  // Auto-translate on initial mount when text comes from page selection
  useEffect(() => {
    if (!isReady || hasDecidedOpening) return;
    setHasDecidedOpening(true);
    if (translatesOnOpen) doTranslate();
  }, [translatesOnOpen, doTranslate, isReady, hasDecidedOpening]);

  // When the mode (tab) changes and there is text, show its finished result or auto-translate
  useEffect(() => {
    const prevMode = prevModeRef.current;
    const currentMode = mode;

    if (prevMode !== currentMode && text.trim()) {
      const finished = finishedRef.current.get(requestKey);
      if (finished) {
        showFinished(finished);
      } else if (autoTranslate) {
        doTranslate();
      }
    }

    // Update ref for next comparison
    prevModeRef.current = currentMode;
  }, [mode, text, requestKey, autoTranslate, doTranslate, showFinished]);

  // Auto-translate once per manual language dropdown change, not on later keystrokes.
  useEffect(() => {
    if (manualLangChangeVersion === handledLangChangeVersionRef.current) return;
    handledLangChangeVersionRef.current = manualLangChangeVersion;
    if (!autoTranslate || !text.trim()) return;
    doTranslate();
  }, [autoTranslate, manualLangChangeVersion, text, doTranslate]);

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
    // Known on the first render with settings, so the card never shows progress it isn't making.
    isIdle:
      isReady &&
      (hasDecidedOpening || !translatesOnOpen) &&
      !isLoading &&
      !result &&
      !partialResult &&
      !error,
    isWordMode,
    isContextMode,
  };
}
