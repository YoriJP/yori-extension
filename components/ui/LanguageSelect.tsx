import { useLocale } from '@/hooks';
import { getLanguageOptions } from '@/lib/lang';
import type { LangCode } from '@/lib/types';
import { cn } from '@/lib/utils';
import { type SelectHTMLAttributes, forwardRef } from 'react';

interface LanguageSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  value: LangCode;
  onChange: (value: LangCode) => void;
}

export const LanguageSelect = forwardRef<HTMLSelectElement, LanguageSelectProps>(
  ({ value, onChange, disabled = false, className, ...props }, ref) => {
    const languageOptions = getLanguageOptions(useLocale());

    return (
      <div className={cn('relative min-w-[100px]', className)}>
        <select
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value as LangCode)}
          disabled={disabled}
          className={cn(
            'w-full appearance-none text-xs font-medium py-2.5 pl-3 pr-8 rounded-lg transition-colors focus:outline-none focus:ring-1 focus:ring-ring',
            disabled
              ? 'bg-muted/50 text-muted-foreground cursor-not-allowed'
              : 'bg-muted hover:bg-muted/80 text-foreground cursor-pointer',
          )}
          {...props}
        >
          {languageOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 right-2.5 flex items-center',
            disabled ? 'text-muted-foreground/50' : 'text-muted-foreground',
          )}
        >
          <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
            <path
              d="M2.5 2L5 4.5L7.5 2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    );
  },
);

LanguageSelect.displayName = 'LanguageSelect';
