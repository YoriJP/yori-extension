import { InlineSettings } from '@/components/InlineSettings';
import { Onboarding } from '@/components/Onboarding';
import { TryIt } from '@/components/TryIt';
import { useI18n, useLangAttribute, useSettings, useTheme } from '@/hooks';
import { isSetUp } from '@/lib/types';
import { useEffect, useState } from 'react';

export function Options() {
  const t = useI18n();
  const { settings, isLoading, updateMultiple } = useSettings();
  /** Setup was finished on this page, so its last step is still to come. */
  const [isTrying, setIsTrying] = useState(false);
  useTheme(settings.theme);
  useLangAttribute();

  useEffect(() => {
    document.title = `Yori - ${t('settings.title')}`;
  }, [t]);

  if (isLoading) {
    return (
      <div className="font-sans min-h-screen bg-background flex items-center justify-center">
        <span className="text-muted-foreground">{t('common.loading')}</span>
      </div>
    );
  }

  if (!isSetUp(settings) || isTrying) {
    return (
      <div className="font-sans min-h-screen bg-background px-5 py-10 text-sm sm:py-20">
        {isSetUp(settings) ? (
          <TryIt settings={settings} onDone={() => setIsTrying(false)} />
        ) : (
          <Onboarding
            settings={settings}
            onSubmit={(changes) => {
              setIsTrying(true);
              return updateMultiple(changes);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="font-sans min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <InlineSettings showBackButton={false} showQuickAccess />
      </div>
    </div>
  );
}
