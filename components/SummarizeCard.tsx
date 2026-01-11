import { useEffect, useRef, useState } from 'react';
import { Copy, Check, RotateCcw, Sparkles, AlertCircle } from 'lucide-react';
import { SkeletonLines } from './ui';
import { SummaryContent } from './SummaryContent';
import { useSummarize } from '@/hooks';
import type { SummaryLength } from '@/lib/ai/summarize';
import { cn, copyRichText } from '@/lib/utils';

interface SummarizeCardProps {
  onClose?: () => void;
}

export function SummarizeCard({ onClose }: SummarizeCardProps) {
  const {
    result,
    partialResult,
    isLoading,
    error,
    contentType,
    doSummarize,
    abort,
  } = useSummarize();

  const [copied, setCopied] = useState(false);
  const [length, setLength] = useState<SummaryLength>('medium');
  const hasAutoStarted = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Auto-start summarization on mount
  useEffect(() => {
    if (!hasAutoStarted.current && !isLoading && !result && !error) {
      hasAutoStarted.current = true;
      doSummarize(length);
    }
  }, [isLoading, result, error, doSummarize, length]);

  const handleLengthChange = (newLength: SummaryLength) => {
    if (newLength === length) return;
    setLength(newLength);
    doSummarize(newLength);
  };

  const displayResult = result || partialResult;
  const hasContent = !!displayResult?.content;

  const handleCopy = async () => {
    if (!displayResult?.content) return;
    
    // Get rendered HTML for rich text copy
    const html = contentRef.current?.innerHTML || '';
    const plainText = displayResult.content;
    
    const success = await copyRichText(html, plainText);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="font-sans w-full flex-1 min-h-0 overflow-hidden flex flex-col bg-background/95 backdrop-blur-sm text-foreground">
      <div className="flex-1 min-h-0 flex flex-col relative">
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center py-8 gap-4 px-6">
            <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center mb-2">
              <AlertCircle className="w-6 h-6 text-red-400" />
            </div>
            <div className="text-sm text-red-300 text-center leading-relaxed">
              {error.message}
            </div>
            <button
              onClick={() => doSummarize(length)}
              className="flex items-center gap-2 px-3 py-1.5 text-sm bg-surface hover:bg-muted rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        ) : !hasContent && isLoading ? (
          <div className="flex-1 p-6 relative">
            <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-background/50 backdrop-blur-[1px]">
              <div className="flex items-center gap-2.5 text-sm font-medium text-accent bg-accent/10 px-4 py-2 rounded-full border border-accent/20 animate-pulse">
                <Sparkles className="w-4 h-4" />
                <span>Reading content...</span>
              </div>
            </div>
            <SkeletonLines lines={[100, 95, 90, 70, 85, 80, 75]} />
            
            <div className="absolute bottom-6 left-0 right-0 flex justify-center z-20">
              <button
                onClick={() => {
                  abort();
                  onClose?.();
                }}
                className="px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground bg-surface hover:bg-muted rounded-full transition-colors border border-border"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : hasContent ? (
          <>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              <div className="p-6">
                <SummaryContent
                  ref={contentRef}
                  content={displayResult.content || ''}
                  enableTimestampLinks={contentType === 'youtube'}
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-3 border-t border-border bg-background/80 backdrop-blur-md shrink-0 flex items-center justify-between gap-2">
              <div className="flex bg-surface/50 p-0.5 rounded-lg border border-border">
                {(['short', 'medium', 'long'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => handleLengthChange(l)}
                    disabled={isLoading}
                    className={cn(
                      "px-2.5 py-1 text-[10px] font-medium rounded-md transition-all duration-200 capitalize",
                      length === l
                        ? "bg-muted text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted",
                      isLoading && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {!isLoading && (
                  <button
                    onClick={() => doSummarize(length)}
                    className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                    title="Regenerate"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={handleCopy}
                  className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                  title={copied ? 'Copied' : 'Copy'}
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
