import { useLocale } from '@/hooks';
import { getPrioritizedLanguageOptions, getShortLanguageName } from '@/lib/lang';
import type { LangCode } from '@/lib/types';
import { ChevronDown } from 'lucide-react';
import { useMemo } from 'react';

interface LanguageSelectProps {
  value: LangCode;
  onChange: (value: LangCode) => void;
  label: string;
  /** Marks the end of a "from → to" pair. */
  showChevron?: boolean;
}

/** Reads as plain text; the browser's own menu opens over it. */
export function LanguageSelect({ value, onChange, label, showChevron }: LanguageSelectProps) {
  const locale = useLocale();
  const options = useMemo(() => getPrioritizedLanguageOptions(locale), [locale]);

  return (
    <span className="relative flex h-7 min-w-0 items-center gap-1 rounded-full px-1.5 transition-colors hover:bg-surface-highlight has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <span className="truncate">{getShortLanguageName(value, locale)}</span>
      {showChevron && <ChevronDown className="size-3.5 shrink-0" strokeWidth={1.75} />}
      <select
        aria-label={label}
        title={label}
        value={value}
        onChange={(e) => onChange(e.target.value as LangCode)}
        className="absolute inset-0 w-full cursor-pointer appearance-none bg-surface text-foreground opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
