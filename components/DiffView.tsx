import { useMemo } from 'react';
import { diffWords } from 'diff';

interface DiffViewProps {
  original: string;
  modified: string;
}

export function DiffView({ original, modified }: DiffViewProps) {
  const changes = useMemo(() => diffWords(original, modified), [original, modified]);

  return (
    <span>
      {changes.map((change, index) => {
        if (change.added) {
          return (
            <span key={index} className="bg-green-500/15 rounded-sm px-0.5">
              {change.value}
            </span>
          );
        }
        if (change.removed) {
          return (
            <span key={index} className="bg-red-500/15 rounded-sm px-0.5">
              {change.value}
            </span>
          );
        }
        return <span key={index}>{change.value}</span>;
      })}
    </span>
  );
}
