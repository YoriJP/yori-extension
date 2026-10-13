import { useI18n, useSummarize } from '@/hooks';
import type { SummaryLength } from '@/lib/ai';
import { describeError } from '@/lib/i18n';
import { AlertCircle, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SummaryContent } from './SummaryContent';
import { CopyButton } from './ui';
import { ToggleGroup } from './ui/ToggleGroup';

interface SummarizeCardProps {
  onClose?: () => void;
}

export function SummarizeCard({ onClose }: SummarizeCardProps) {
  const { result, partialResult, isLoading, phase, error, contentType, doSummarize, abort } =
    useSummarize();

  const t = useI18n();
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

  return (
    <div className="font-sans w-full flex-1 min-h-0 overflow-hidden flex flex-col bg-background/95 backdrop-blur-sm text-foreground">
      <div className="flex-1 min-h-0 flex flex-col relative">
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center py-8 gap-4 px-6">
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-2">
              <AlertCircle className="w-6 h-6 text-destructive" />
            </div>
            <div className="text-sm text-destructive text-center leading-relaxed">
              {describeError(error, t)}
            </div>
            <button
              type="button"
              onClick={() => doSummarize(length)}
              className="flex items-center gap-2 px-3 py-1.5 text-sm bg-surface hover:bg-muted rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('common.retry')}
            </button>
          </div>
        ) : !hasContent && isLoading ? (
          <div className="flex-1 p-6 relative">
            <div className="h-full rounded-xl border border-border/40 bg-surface/70 p-5">
              <div className="space-y-4 opacity-80">
                <div className="space-y-2">
                  <div className="h-3 w-[38%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-full rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[93%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[81%] rounded bg-muted animate-pulse" />
                </div>

                <div className="space-y-2 pt-1">
                  <div className="h-3 w-[34%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[89%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[96%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[76%] rounded bg-muted animate-pulse" />
                </div>

                <div className="space-y-2 pt-1">
                  <div className="h-3 w-[31%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[84%] rounded bg-muted animate-pulse" />
                  <div className="h-3 w-[68%] rounded bg-muted animate-pulse" />
                </div>
              </div>
            </div>

            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-background/35 backdrop-blur-[1.5px]">
              <div className="flex items-center gap-2.5 text-sm font-medium text-accent bg-accent/10 px-4 py-2 rounded-full border border-accent/20 shadow-sm">
                <Sparkles className="w-4 h-4" />
                <span>
                  {phase === 'extracting' ? t('common.readingContent') : t('common.summarizing')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  abort();
                  onClose?.();
                }}
                className="px-4 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground bg-surface hover:bg-muted rounded-full transition-colors border border-border"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : hasContent ? (
          <>
            {/* Content area - flex column to pass height constraints down */}
            <div className="flex-1 min-h-0 flex flex-col px-4 pt-4">
              {/* Card - participates in flex, clips overflow */}
              <div className="bg-surface rounded-xl shadow-sm flex-1 min-h-0 flex flex-col overflow-hidden">
                {/* Scroll area - inside card, with padding */}
                <div className="overflow-y-auto custom-scrollbar flex-1 min-h-0 px-4 py-4">
                  <SummaryContent
                    ref={contentRef}
                    content={displayResult.content || ''}
                    enableTimestampLinks={contentType === 'youtube'}
                  />
                </div>
              </div>
            </div>

            {/* Footer - shrink-0 so it never shrinks */}
            <div className="px-4 py-3 shrink-0 flex items-center justify-between gap-2">
              <ToggleGroup
                options={[
                  { value: 'short', label: t('summarize.short') },
                  { value: 'medium', label: t('summarize.medium') },
                  { value: 'long', label: t('summarize.long') },
                ]}
                value={length}
                onValueChange={handleLengthChange}
                disabled={isLoading}
                size="sm"
              />
              <div className="flex items-center gap-1">
                {!isLoading && (
                  <button
                    type="button"
                    onClick={() => doSummarize(length)}
                    className="p-2 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                    title={t('summarize.regenerate')}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <CopyButton
                  size="md"
                  getText={() => displayResult.content || ''}
                  getHtml={() => contentRef.current?.innerHTML || ''}
                />
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
