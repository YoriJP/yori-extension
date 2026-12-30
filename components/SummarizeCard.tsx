import { useSummarize } from '@/hooks';
import type { SummaryLength } from '@/lib/ai';
import { useEffect, useRef, useState } from 'react';
import { SummaryView } from './SummaryView';

interface SummarizeCardProps {
  onOpenSettings: () => void;
}

export function SummarizeCard({ onOpenSettings }: SummarizeCardProps) {
  const summary = useSummarize();
  const { doSummarize } = summary;
  const [length, setLength] = useState<SummaryLength>('medium');
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    doSummarize(length);
  }, [doSummarize, length]);

  return (
    <SummaryView
      summary={summary}
      length={length}
      onLengthChange={(next) => {
        setLength(next);
        doSummarize(next);
      }}
      onRegenerate={() => doSummarize(length)}
      onOpenSettings={onOpenSettings}
    />
  );
}
