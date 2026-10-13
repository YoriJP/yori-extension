import { useI18n } from '@/hooks';
import { cn, copyRichText, copyText } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CopyButtonProps {
  getText: () => string;
  /** Rendered HTML, so pasting into rich text editors keeps formatting. */
  getHtml?: () => string;
  size?: 'sm' | 'md';
}

export function CopyButton({ getText, getHtml, size = 'sm' }: CopyButtonProps) {
  const t = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  const handleCopy = async () => {
    const text = getText();
    if (!text) return;
    const html = getHtml?.();
    const success = html ? await copyRichText(html, text) : await copyText(text);
    if (success) setCopied(true);
  };

  const iconClassName = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        'transition-colors text-muted-foreground hover:text-foreground hover:bg-muted',
        size === 'sm' ? 'p-1.5 rounded-md' : 'p-2 rounded-lg',
      )}
      title={copied ? t('common.copied') : t('common.copy')}
      aria-label={copied ? t('common.copied') : t('common.copy')}
    >
      {copied ? (
        <Check className={cn(iconClassName, 'text-success')} />
      ) : (
        <Copy className={iconClassName} />
      )}
    </button>
  );
}
