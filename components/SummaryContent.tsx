import { cn } from '@/lib/utils';

interface SummaryContentProps {
  summary: string;
  keyPoints?: string[];
  className?: string;
}

export function SummaryContent({ summary, keyPoints, className }: SummaryContentProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <p className="text-base leading-relaxed text-foreground select-text">{summary}</p>
      {keyPoints && keyPoints.length > 0 && (
        <ul className="space-y-2 border-t border-border/40 pt-4">
          {keyPoints.map((point, index) => (
            <li key={index} className="flex gap-3 text-sm text-foreground/90 leading-relaxed">
              <span className="text-accent select-none shrink-0 mt-1.5">•</span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
