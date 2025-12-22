import { useEffect, useRef, useState } from 'react';
import { Copy, Check, RotateCcw, Sparkles } from 'lucide-react';
import { SkeletonLines } from './ui';
import { useSummarize } from '@/hooks';

interface SummarizeCardProps {
  onClose?: () => void;
}

export function SummarizeCard({ onClose }: SummarizeCardProps) {
  const {
    result,
    partialResult,
    isLoading,
    error,
    doSummarize,
    abort,
  } = useSummarize();

  const [copied, setCopied] = useState(false);
  const hasAutoStarted = useRef(false);

  // Auto-start summarization on mount
  useEffect(() => {
    if (!hasAutoStarted.current && !isLoading && !result && !error) {
      hasAutoStarted.current = true;
      doSummarize();
    }
  }, [isLoading, result, error, doSummarize]);

  const displayResult = result || partialResult;
  const hasSummary = !!displayResult?.summary;

  const handleCopy = async () => {
    if (!displayResult?.summary) return;
    await navigator.clipboard.writeText(displayResult.summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="font-sans w-full flex-1 min-h-0 overflow-hidden flex flex-col bg-background text-foreground p-4">
      <div className="flex-1 min-h-0 flex flex-col">
        {error ? (
          // Error state
          <div className="flex-1 flex flex-col items-center justify-center py-8 gap-4">
            <div className="text-sm text-red-400 text-center px-4">
              {error.message}
            </div>
            <button
              onClick={doSummarize}
              className="flex items-center gap-2 px-3 py-1.5 text-sm bg-surface hover:bg-muted rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        ) : hasSummary ? (
          // Result state
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-4">
              <p className="text-[15px] leading-relaxed text-foreground select-text selection:bg-accent/30">
                {displayResult?.summary}
              </p>

              {displayResult?.keyPoints && displayResult.keyPoints.length > 0 && (
                <ul className="space-y-2 border-t border-border/40 pt-4">
                  {displayResult.keyPoints.map((point, i) => (
                    <li key={i} className="flex gap-3 text-sm text-foreground/90 leading-relaxed">
                      <span className="text-accent select-none shrink-0 mt-0.5">•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-1 pt-3 mt-2 border-t border-border/40 shrink-0">
              <button
                onClick={handleCopy}
                className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                title={copied ? 'Copied' : 'Copy'}
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              {!isLoading && (
                <button
                  onClick={doSummarize}
                  className="p-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  title="Retry"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          // Loading state
          <div className="flex-1 flex flex-col items-center justify-center py-8 gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="w-4 h-4 animate-pulse" />
              <span>Summarizing...</span>
            </div>
            <SkeletonLines />
            
            {/* Cancel button */}
            <button
              onClick={() => {
                abort();
                onClose?.();
              }}
              className="mt-2 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground bg-surface hover:bg-muted rounded-lg transition-colors"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
