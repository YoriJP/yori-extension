import { cn } from '@/lib/utils';
import type { CSSProperties } from 'react';

interface SkeletonProps {
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({ className, style }: SkeletonProps) {
  return <div className={cn('rounded bg-muted animate-pulse', className)} style={style} />;
}

interface SkeletonLinesProps {
  lines?: number[];
  className?: string;
}

export function SkeletonLines({ lines = [100, 85, 65], className }: SkeletonLinesProps) {
  return (
    <div className={cn('space-y-2.5 w-full max-w-[280px]', className)}>
      {lines.map((width, i) => (
        <Skeleton key={`${i}-${width}`} className="h-3" style={{ width: `${width}%` }} />
      ))}
    </div>
  );
}
