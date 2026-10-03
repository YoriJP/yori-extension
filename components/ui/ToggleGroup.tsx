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
  className?: string;
}

export function ToggleGroup<T extends string>({
  options,
  value,
  onValueChange,
  disabled = false,
  size = 'default',
  className,
}: ToggleGroupProps<T>) {
  return (
    <div className={cn('flex bg-surface p-1 rounded-lg', className)}>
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
              'flex items-center justify-center gap-2 rounded-md font-medium transition-all',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs',
              isSelected
                ? 'bg-surface-highlight text-foreground shadow-sm'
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
