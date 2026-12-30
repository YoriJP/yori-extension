import { diffWords } from 'diff';
import { useMemo } from 'react';

interface ChangedTextProps {
  original: string;
  modified: string;
}

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

/** The modified text, with the words that weren't in the original highlighted. */
export function ChangedText({ original, modified }: ChangedTextProps) {
  const changes = useMemo(
    () =>
      diffWords(original, modified, { intlSegmenter: segmenter }).filter(({ removed }) => !removed),
    [original, modified],
  );

  return changes.map(({ added, value }, index) => {
    // biome-ignore lint/suspicious/noArrayIndexKey: the pieces have no identity beyond their order.
    if (!added || !value.trim()) return <span key={index}>{value}</span>;
    const [, before, text, after] = value.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? ['', '', value, ''];
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: the pieces have no identity beyond their order.
      <span key={index}>
        {before}
        <mark className="-mx-px rounded bg-mark box-decoration-clone px-0.5 py-px text-inherit">
          {text}
        </mark>
        {after}
      </span>
    );
  });
}
