import { useI18n, type useSummarize } from '@/hooks';
import type { SummaryLength } from '@/lib/ai';
import { RotateCcw } from 'lucide-react';
import { useRef } from 'react';
import { ErrorMessage } from './ErrorMessage';
import { NotesArea } from './Notes';
import { CopyButton, IconButton, Markdown, SkeletonLines } from './ui';
import { ToggleGroup } from './ui/ToggleGroup';

interface SummaryViewProps {
  summary: ReturnType<typeof useSummarize>;
  length: SummaryLength;
  onLengthChange: (length: SummaryLength) => void;
  onRegenerate: () => void;
  onOpenSettings: () => void;
}

export function SummaryView({
  summary,
  length,
  onLengthChange,
  onRegenerate,
  onOpenSettings,
}: SummaryViewProps) {
  const t = useI18n();
  const mainRef = useRef<HTMLDivElement>(null);
  const pointsRef = useRef<HTMLDivElement>(null);
  const { result, partialResult, isLoading, phase, error, contentType } = summary;

  if (error) {
    return <ErrorMessage error={error} onRetry={onRegenerate} onOpenSettings={onOpenSettings} />;
  }

  const shown = result ?? partialResult;
  const points = (shown?.points ?? []).filter((point) => point?.title || point?.text);
  const linkTimestamps = contentType === 'youtube';

  const loadingText = phase === 'extracting' ? t('common.readingContent') : t('common.summarizing');

  return (
    <>
      <output className="sr-only">{isLoading ? loadingText : result?.mainPoint}</output>
      <div className="shrink-0 px-6 pt-[22px] pb-3">
        {shown?.mainPoint ? (
          <div
            ref={mainRef}
            className="fade-bottom custom-scrollbar max-h-[var(--answer-max-height,280px)] overflow-y-auto pr-[var(--close-button-room,0px)] text-[19px] font-medium leading-[1.42] tracking-[-0.014em] text-pretty select-text"
          >
            <Markdown enableTimestampLinks={linkTimestamps}>{shown.mainPoint}</Markdown>
          </div>
        ) : (
          <SkeletonLines />
        )}

        <div className="mt-2 flex h-8 items-center">
          {!result ? (
            <span aria-hidden="true" className="text-[13px] text-muted-foreground">
              {loadingText}
            </span>
          ) : (
            <>
              <div className="-ml-2 flex">
                <CopyButton
                  getText={() =>
                    [
                      shown?.mainPoint,
                      ...points.map(({ title, text }) => `- **${title}**: ${text}`),
                    ].join('\n\n')
                  }
                  getHtml={() =>
                    [mainRef, pointsRef].map((ref) => ref.current?.innerHTML ?? '').join('')
                  }
                />
                <IconButton
                  icon={RotateCcw}
                  label={t('summarize.regenerate')}
                  onClick={onRegenerate}
                />
              </div>
              <ToggleGroup
                variant="plain"
                className="-mr-2 ml-auto"
                options={[
                  { value: 'short', label: t('summarize.short') },
                  { value: 'medium', label: t('summarize.medium') },
                  { value: 'long', label: t('summarize.long') },
                ]}
                value={length}
                onValueChange={(next) => next !== length && onLengthChange(next)}
              />
            </>
          )}
        </div>
      </div>

      {points.length > 0 && (
        <NotesArea className="pt-1 pb-2">
          <div ref={pointsRef} className="divide-y divide-note-border text-sm select-text">
            {points.map(({ title, text }, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: points only ever grow in place.
              <div key={index} className="py-3">
                <strong className="block font-medium text-foreground">{title}</strong>
                <Markdown enableTimestampLinks={linkTimestamps}>{text ?? ''}</Markdown>
              </div>
            ))}
          </div>
        </NotesArea>
      )}
    </>
  );
}
