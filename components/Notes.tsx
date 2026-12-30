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

interface NoteList {
  examples: Example[];
  insights: Insight[];
}

/** Drops entries that are missing or, while streaming, still empty. */
export function getNotes(
  answer: { examples?: Partial<Example>[] | null; insights?: Partial<Insight>[] | null } | null,
): NoteList {
  return {
    examples: (answer?.examples ?? []).filter((e): e is Example => !!e?.sentence),
    insights: (answer?.insights ?? []).filter((i): i is Insight => !!(i?.phrase || i?.note)),
  };
}

export function LearningNotes({ examples, insights }: NoteList) {
  return (
    <div className="space-y-3.5 select-text">
      {examples.map((example, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: entries only ever grow in place.
        <div key={`example-${index}`}>
          <div data-example className="text-[14.5px] text-foreground/90">
            {example.sentence}
          </div>
          <div>{example.translation}</div>
        </div>
      ))}
      {insights.map((insight, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: entries only ever grow in place.
        <div key={`insight-${index}`}>
          {insight.phrase && (
            <div
              data-phrase
              className="mb-1.5 -ml-px w-fit rounded-md bg-tag px-[7px] py-0.5 font-medium leading-[1.4] text-tag-foreground"
            >
              {insight.phrase}
            </div>
          )}
          <div>{insight.note}</div>
        </div>
      ))}
    </div>
  );
}
