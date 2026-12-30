import { useI18n } from '@/hooks';
import { describeError, getErrorRecovery } from '@/lib/i18n';
import { Button } from './ui';

interface ErrorMessageProps {
  error: Error;
  onRetry: () => void;
  onOpenSettings: () => void;
}

/** What went wrong, next to the buttons that can fix it. */
export function ErrorMessage({ error, onRetry, onOpenSettings }: ErrorMessageProps) {
  const t = useI18n();
  const { settings, retry } = getErrorRecovery(error);

  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-8">
      <p className="text-center text-sm leading-relaxed text-destructive">
        {describeError(error, t)}
      </p>
      {(settings || retry) && (
        <div className="flex items-center gap-2">
          {settings && (
            <Button size="sm" onClick={onOpenSettings}>
              {t('card.openSettings')}
            </Button>
          )}
          {retry && (
            <Button size="sm" variant="secondary" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
