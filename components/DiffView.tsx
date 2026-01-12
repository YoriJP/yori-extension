import { diffWords } from 'diff';
import { useMemo } from 'react';

interface DiffViewProps {
  original: string;
  modified: string;
}

export function DiffView({ original, modified }: DiffViewProps) {
  const changes = useMemo(() => diffWords(original, modified), [original, modified]);

  return (
    <span>
      {changes.map((change, index) => {
        const key = `${index}-${change.added ? 'add' : change.removed ? 'rm' : 'eq'}`;
        if (change.added) {
          return (
            <span key={key} className="bg-green-500/15 rounded-sm px-0.5">
              {change.value}
            </span>
          );
        }
        if (change.removed) {
          return (
            <span key={key} className="bg-red-500/15 rounded-sm px-0.5">
              {change.value}
            </span>
          );
        }
        return <span key={key}>{change.value}</span>;
      })}
    </span>
  );
}
