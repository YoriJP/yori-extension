import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import { type ButtonHTMLAttributes, forwardRef } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'action';
  size?: 'sm' | 'md' | 'lg' | 'icon' | 'pill';
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', isLoading, children, disabled, ...props },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-150',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          'disabled:pointer-events-none disabled:opacity-50',

          variant === 'primary' && 'bg-primary text-primary-foreground shadow hover:bg-primary/90',
          variant === 'secondary' && 'bg-muted text-muted-foreground hover:bg-muted/80',
          variant === 'ghost' && 'hover:bg-muted hover:text-muted-foreground',
          variant === 'action' && 'bg-action text-action-foreground hover:bg-action/90',
          variant === 'outline' &&
            'border border-input bg-transparent shadow-sm hover:bg-muted hover:text-muted-foreground',

          size === 'sm' && 'h-8 px-3 text-xs',
          size === 'md' && 'h-9 px-4 text-sm',
          size === 'lg' && 'h-10 px-5 text-base',
          size === 'icon' && 'h-9 w-9',
          size === 'pill' && 'h-8 rounded-full px-4 text-[13px]',

          className,
        )}
        {...props}
      >
        {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
