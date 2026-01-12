import { cn } from '@/lib/utils';
import { forwardRef } from 'react';
import { Markdown } from './ui';

interface SummaryContentProps {
  content: string;
  enableTimestampLinks?: boolean;
  className?: string;
}

/**
 * Summary content wrapper component.
 * Uses Markdown renderer internally for flexible content display.
 */
export const SummaryContent = forwardRef<HTMLDivElement, SummaryContentProps>(
  function SummaryContent({ content, enableTimestampLinks = false, className }, ref) {
    return (
      <Markdown
        ref={ref}
        enableTimestampLinks={enableTimestampLinks}
        className={cn('animate-in fade-in duration-300', className)}
      >
        {content}
      </Markdown>
    );
  },
);
