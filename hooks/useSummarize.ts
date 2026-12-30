import { type SummaryLength, summarizeContent, summarizeText } from '@/lib/ai';
import type { SummaryResult } from '@/lib/ai/schemas';
import { extractCurrentPageContent, extractFromActiveTab, isExtensionContext } from '@/lib/content';
import { useCallback, useEffect, useRef, useState } from 'react';

interface UseSummarizeOptions {
  onError?: (error: Error) => void;
}

type ContentType = 'youtube' | 'page' | 'text' | null;
type SummarizePhase = 'idle' | 'extracting' | 'summarizing';

interface UseSummarizeReturn {
  /** Final summary result */
  result: SummaryResult | null;
  /** Partial result during streaming */
  partialResult: Partial<SummaryResult> | null;
  /** Is any processing happening */
  isLoading: boolean;
  /** Current loading phase */
  phase: SummarizePhase;
  /** Error if any */
  error: Error | null;
  /** Type of content being summarized (for YouTube timestamp support) */
  contentType: ContentType;
  /** Start summarization of current page */
  doSummarize: (length?: SummaryLength) => Promise<void>;
  /** Summarize provided text */
  doSummarizeText: (text: string, length?: SummaryLength) => Promise<void>;
  /** Abort current operation */
  abort: () => void;
  /** Clear all state */
  clear: () => void;
}

export function useSummarize(options: UseSummarizeOptions = {}): UseSummarizeReturn {
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [partialResult, setPartialResult] = useState<Partial<SummaryResult> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [phase, setPhase] = useState<SummarizePhase>('idle');
  const [error, setError] = useState<Error | null>(null);
  const [contentType, setContentType] = useState<ContentType>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const abort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const clear = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setResult(null);
    setPartialResult(null);
    setIsLoading(false);
    setPhase('idle');
    setError(null);
    setContentType(null);
  }, []);

  const handleError = useCallback((err: unknown) => {
    const error = err instanceof Error ? err : new Error(String(err));
    const errorMessage = String(error.message ?? '').toLowerCase();
    const isAbortError = error.name === 'AbortError' || errorMessage.includes('aborted');

    if (!isAbortError) {
      setError(error);
      optionsRef.current.onError?.(error);
    }
  }, []);

  const doSummarize = useCallback(
    async (length: SummaryLength = 'medium') => {
      abort();
      setResult(null);
      setPartialResult(null);
      setError(null);
      setIsLoading(true);
      setPhase('extracting');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        // Use messaging when in popup/options context, direct extraction otherwise
        const content = isExtensionContext()
          ? await extractFromActiveTab()
          : await extractCurrentPageContent();

        if (controller.signal.aborted) {
          return;
        }

        setContentType(content.type);

        setPhase('summarizing');

        const summaryResult = await summarizeContent({
          content,
          length,
          signal: controller.signal,
          onPartialResult: (partial) => {
            if (!controller.signal.aborted) setPartialResult(partial);
          },
        });

        if (!controller.signal.aborted) setResult(summaryResult);
      } catch (err) {
        if (!controller.signal.aborted) handleError(err);
      } finally {
        // Only clear if we are still the active controller
        if (abortControllerRef.current === controller) {
          setIsLoading(false);
          setPhase('idle');
          abortControllerRef.current = null;
        }
      }
    },
    [abort, handleError],
  );

  const doSummarizeText = useCallback(
    async (text: string, length: SummaryLength = 'medium') => {
      if (!text.trim()) return;

      abort();
      setResult(null);
      setPartialResult(null);
      setError(null);
      setIsLoading(true);
      setPhase('summarizing');
      setContentType('text');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const summaryResult = await summarizeText({
          text,
          length,
          signal: controller.signal,
          onPartialResult: (partial) => {
            if (!controller.signal.aborted) setPartialResult(partial);
          },
        });

        if (!controller.signal.aborted) setResult(summaryResult);
      } catch (err) {
        if (!controller.signal.aborted) handleError(err);
      } finally {
        // Only clear if we are still the active controller
        if (abortControllerRef.current === controller) {
          setIsLoading(false);
          setPhase('idle');
          abortControllerRef.current = null;
        }
      }
    },
    [abort, handleError],
  );

  return {
    result,
    partialResult,
    isLoading,
    phase,
    error,
    contentType,
    doSummarize,
    doSummarizeText,
    abort,
    clear,
  };
}
