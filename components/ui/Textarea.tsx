import { cn } from '@/lib/utils';
import { type TextareaHTMLAttributes, forwardRef, useEffect, useRef } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  autoResize?: boolean;
  minRows?: number;
  maxRows?: number;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, autoResize = true, minRows = 3, maxRows = 10, onChange, ...props }, ref) => {
    const internalRef = useRef<HTMLTextAreaElement>(null);
    const textareaRef = (ref as React.RefObject<HTMLTextAreaElement>) || internalRef;

    const adjustHeight = () => {
      const textarea = textareaRef.current;
      if (!textarea || !autoResize) return;

      textarea.style.height = 'auto';

      const computedStyle = window.getComputedStyle(textarea);
      const lineHeight = Number.parseInt(computedStyle.lineHeight) || 24;
      const paddingTop = Number.parseInt(computedStyle.paddingTop) || 0;
      const paddingBottom = Number.parseInt(computedStyle.paddingBottom) || 0;

      const minHeight = lineHeight * minRows + paddingTop + paddingBottom;
      const maxHeight = lineHeight * maxRows + paddingTop + paddingBottom;

      const newHeight = Math.min(Math.max(textarea.scrollHeight, minHeight), maxHeight);
      textarea.style.height = `${newHeight}px`;
    };

    // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally re-run when value changes to adjust height
    useEffect(() => {
      adjustHeight();
    }, [props.value]);

    return (
      <textarea
        ref={textareaRef}
        className={cn(
          'w-full resize-none bg-transparent border-none',
          'text-base leading-relaxed',
          'text-foreground placeholder:text-muted-foreground',
          'focus:outline-none focus:ring-0',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'overflow-y-auto custom-scrollbar',
          className,
        )}
        onChange={(e) => {
          onChange?.(e);
          adjustHeight();
        }}
        rows={minRows}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
