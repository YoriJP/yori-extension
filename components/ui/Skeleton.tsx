import { cn } from '@/lib/utils';

/** Placeholder lines where the answer will appear. */
export function SkeletonLines({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('space-y-3 py-1.5 motion-safe:animate-pulse', className)}>
      <div className="h-3.5 w-[94%] rounded-full bg-surface-highlight/70" />
      <div className="h-3.5 w-[58%] rounded-full bg-surface-highlight/70" />
    </div>
  );
}
