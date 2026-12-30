import { useI18n } from '@/hooks';
import { copyRichText, copyText } from '@/lib/utils';
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { IconButton } from './IconButton';

interface CopyButtonProps {
  getText: () => string;
  /** Rendered HTML, so pasting into rich text editors keeps formatting. */
  getHtml?: () => string;
  /** Shows the word, for when copying is the main thing to do. */
  labeled?: boolean;
}

export function CopyButton({ getText, getHtml, labeled = false }: CopyButtonProps) {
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

  const label = copied ? t('common.copied') : t('common.copy');
  if (labeled) {
    return (
      <Button variant="action" size="pill" onClick={handleCopy}>
        {label}
      </Button>
    );
  }
  return <IconButton icon={copied ? Check : Copy} label={label} onClick={handleCopy} />;
}
