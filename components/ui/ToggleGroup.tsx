import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export interface ToggleGroupOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export interface ToggleGroupProps<T extends string> {
  options: ToggleGroupOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  disabled?: boolean;
  size?: 'sm' | 'default';
  /** `plain` has no tray, for sitting in a row with other actions. */
  variant?: 'tray' | 'plain';
  className?: string;
}

export function ToggleGroup<T extends string>({
  options,
  value,
  onValueChange,
  disabled = false,
  size = 'default',
  variant = 'tray',
  className,
}: ToggleGroupProps<T>) {
  return (
    <div className={cn('flex', variant === 'tray' && 'bg-surface p-1 rounded-lg', className)}>
      {options.map((option) => {
        const isSelected = value === option.value;
        const Icon = option.icon;

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onValueChange(option.value)}
            disabled={disabled}
            className={cn(
              'flex items-center justify-center gap-2 font-medium transition-colors whitespace-nowrap',
              variant === 'plain'
                ? 'h-7 rounded-full px-2.5 text-[13px]'
                : cn('rounded-md text-xs', size === 'sm' ? 'px-2.5 py-1' : 'px-3 py-1.5'),
              isSelected
                ? cn(
                    'text-foreground',
                    variant === 'tray'
                      ? 'bg-surface-highlight shadow-sm'
                      : 'bg-surface-highlight/70',
                  )
                : 'text-muted-foreground hover:text-foreground',
              disabled && 'opacity-50 cursor-not-allowed',
            )}
          >
            {Icon && (
              <Icon className={cn('w-3.5 h-3.5', isSelected ? 'text-accent' : 'opacity-70')} />
            )}
            <span className="capitalize">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
