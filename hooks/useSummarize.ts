import { useState, useCallback, useRef } from 'react';
import { extractCurrentPageContent } from '@/lib/content';
import { summarizeContent, summarizeText } from '@/lib/ai/summarize';
import type { SummaryResult } from '@/lib/ai/schemas';

interface UseSummarizeOptions {
  onError?: (error: Error) => void;
}

interface UseSummarizeReturn {
  /** Final summary result */
  result: SummaryResult | null;
  /** Partial result during streaming */
  partialResult: Partial<SummaryResult> | null;
  /** Is any processing happening */
  isLoading: boolean;
  /** Error if any */
  error: Error | null;
  /** Start summarization of current page */
  doSummarize: () => Promise<void>;
  /** Summarize provided text */
  doSummarizeText: (text: string) => Promise<void>;
  /** Abort current operation */
  abort: () => void;
  /** Clear all state */
  clear: () => void;
}

export function useSummarize(options: UseSummarizeOptions = {}): UseSummarizeReturn {
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [partialResult, setPartialResult] = useState<Partial<SummaryResult> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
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
    setIsLoading(false);
    setError(null);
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

  const doSummarize = useCallback(async () => {
    abort();
    setResult(null);
    setPartialResult(null);
    setError(null);
    setIsLoading(true);
    
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const content = await extractCurrentPageContent();

      if (controller.signal.aborted) {
        return;
      }

      const summaryResult = await summarizeContent({
        content,
        signal: controller.signal,
        onPartialResult: (partial) => setPartialResult(partial),
      });

      setResult(summaryResult);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
      // Only clear if we are still the active controller
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, [abort, handleError]);

  const doSummarizeText = useCallback(async (text: string) => {
    if (!text.trim()) return;

    abort();
    setResult(null);
    setPartialResult(null);
    setError(null);
    setIsLoading(true);
    
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const summaryResult = await summarizeText({
        text,
        signal: controller.signal,
        onPartialResult: (partial) => setPartialResult(partial),
      });

      setResult(summaryResult);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
      // Only clear if we are still the active controller
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, [abort, handleError]);

  return {
    result,
    partialResult,
    isLoading,
    error,
    doSummarize,
    doSummarizeText,
    abort,
    clear,
  };
}
