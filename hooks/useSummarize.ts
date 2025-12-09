import { useState, useCallback, useRef } from 'react';
import { extractCurrentPageContent, ContentExtractionError } from '@/lib/content';
import { summarize } from '@/lib/ai/summarize';
import type { ExtractedContent } from '@/lib/content';
import type { SummaryResult } from '@/lib/ai/schemas';

interface UseSummarizeOptions {
  onError?: (error: Error) => void;
}

export type SummarizeStage = 'idle' | 'extracting' | 'summarizing';

interface UseSummarizeReturn {
  /** Final summary result */
  result: SummaryResult | null;
  /** Partial result during streaming */
  partialResult: Partial<SummaryResult> | null;
  /** Extracted content metadata */
  extractedContent: ExtractedContent | null;
  /** Current processing stage */
  stage: SummarizeStage;
  /** Is any processing happening */
  isLoading: boolean;
  /** Error if any */
  error: Error | null;
  /** Start summarization of current page */
  doSummarize: () => Promise<void>;
  /** Abort current operation */
  abort: () => void;
  /** Clear all state */
  clear: () => void;
}

export function useSummarize(options: UseSummarizeOptions = {}): UseSummarizeReturn {
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [partialResult, setPartialResult] = useState<Partial<SummaryResult> | null>(null);
  const [extractedContent, setExtractedContent] = useState<ExtractedContent | null>(null);
  const [stage, setStage] = useState<SummarizeStage>('idle');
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
    setExtractedContent(null);
    setStage('idle');
    setError(null);
  }, []);

  const doSummarize = useCallback(async () => {
    // Abort any existing operation
    abort();
    
    // Reset state
    setResult(null);
    setPartialResult(null);
    setExtractedContent(null);
    setError(null);
    
    abortControllerRef.current = new AbortController();

    try {
      // Stage 1: Extract content
      setStage('extracting');
      const content = await extractCurrentPageContent();
      setExtractedContent(content);

      // Check if aborted during extraction
      if (abortControllerRef.current?.signal.aborted) {
        return;
      }

      // Stage 2: Summarize
      setStage('summarizing');
      const summaryResult = await summarize({
        content,
        signal: abortControllerRef.current.signal,
        onPartialResult: (partial) => setPartialResult(partial),
        onError: (err) => {
          setError(err);
          optionsRef.current.onError?.(err);
        },
      });

      setResult(summaryResult);
    } catch (err) {
      if (err instanceof Error) {
        const isAbortError =
          err.name === 'AbortError' ||
          err.message.toLowerCase().includes('aborted');

        if (!isAbortError) {
          // Handle ContentExtractionError with user-friendly messages
          if (err instanceof ContentExtractionError) {
            setError(err);
          } else {
            setError(err);
          }
          optionsRef.current.onError?.(err);
        }
      }
    } finally {
      setStage('idle');
      abortControllerRef.current = null;
    }
  }, [abort]);

  return {
    result,
    partialResult,
    extractedContent,
    stage,
    isLoading: stage !== 'idle',
    error,
    doSummarize,
    abort,
    clear,
  };
}
