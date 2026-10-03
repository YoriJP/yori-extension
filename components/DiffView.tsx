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
            <ins key={key} className="bg-success/15 rounded-sm px-0.5 no-underline">
              {change.value}
            </ins>
          );
        }
        if (change.removed) {
          return (
            <del key={key} className="bg-destructive/15 rounded-sm px-0.5 line-through">
              {change.value}
            </del>
          );
        }
        return <span key={key}>{change.value}</span>;
      })}
    </span>
  );
}
