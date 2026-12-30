import { useI18n } from '@/hooks';
import { describeError, getErrorRecovery } from '@/lib/i18n';
import { Button } from './ui';

interface ErrorMessageProps {
  error: Error;
  onRetry: () => void;
  onOpenSettings: () => void;
  /** Offered where the text that failed is out of view. */
  onEdit?: () => void;
}

/** What went wrong, above the buttons that can fix it. */
export function ErrorMessage({ error, onRetry, onOpenSettings, onEdit }: ErrorMessageProps) {
  const t = useI18n();
  const { settings, retry } = getErrorRecovery(error);

  return (
    <div role="alert" className="px-6 pt-[22px] pb-5">
      <p className="pr-[var(--close-button-room,0px)] text-base font-medium leading-normal text-pretty">
        {describeError(error, t)}
      </p>
      {(settings || retry || onEdit) && (
        <div className="mt-4 flex items-center gap-2">
          {settings && (
            <Button variant="action" size="pill" onClick={onOpenSettings}>
              {t('card.openSettings')}
            </Button>
          )}
          {retry && (
            <Button variant={settings ? 'ghost' : 'action'} size="pill" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          )}
          {onEdit && (
            <Button variant="ghost" size="pill" onClick={onEdit}>
              {t('card.edit')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
