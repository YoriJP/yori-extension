import type { Insight } from '@/lib/types';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/** The tinted area under an answer, so what explains it never reads as part of it. */
export function NotesArea({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'custom-scrollbar min-h-0 overflow-y-auto border-t border-note-border bg-note px-6 pt-4 pb-5',
        'text-[13.5px] leading-[1.55] text-pretty text-muted-foreground',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface Example {
  sentence: string;
  translation: string;
}

/** Tolerates half-arrived entries, since notes render while they stream. */
export function LearningNotes({
  examples = [],
  insights = [],
}: {
  examples?: Partial<Example>[];
  insights?: Partial<Insight>[];
}) {
  return (
    <div className="space-y-3.5 select-text">
      {examples.map(
        (example, index) =>
          example?.sentence && (
            // biome-ignore lint/suspicious/noArrayIndexKey: entries only ever grow in place.
            <div key={`example-${index}`}>
              <div className="text-[14.5px] text-foreground/90">{example.sentence}</div>
              <div>{example.translation}</div>
            </div>
          ),
      )}
      {insights.map(
        (insight, index) =>
          (insight?.phrase || insight?.note) && (
            // biome-ignore lint/suspicious/noArrayIndexKey: entries only ever grow in place.
            <div key={`insight-${index}`}>
              {insight.phrase && (
                <div className="mb-1.5 -ml-px w-fit rounded-md bg-tag px-[7px] py-0.5 font-medium leading-[1.4] text-tag-foreground">
                  {insight.phrase}
                </div>
              )}
              <div>{insight.note}</div>
            </div>
          ),
      )}
    </div>
  );
}
