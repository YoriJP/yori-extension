import { YoriCard } from '@/components/YoriCard';
import { useI18n, useLangAttribute, useSettings, useTheme } from '@/hooks';
import { useEffect } from 'react';

export function Popup() {
  const t = useI18n();
  const { settings, isLoading } = useSettings();
  useTheme(settings.theme);
  useLangAttribute();

  const hasApiKey = !!settings.apiKeys[settings.provider];

  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;

  useEffect(() => {
    if (!isLoading && needsOnboarding) {
      browser.runtime.openOptionsPage();
      window.close();
    }
  }, [isLoading, needsOnboarding]);

  if (isLoading || needsOnboarding) {
    return (
      <div className="font-sans w-[480px] h-[200px] bg-background flex items-center justify-center">
        <span className="text-muted-foreground">{t('common.loading')}</span>
      </div>
    );
  }

  return (
    <div className="font-sans w-[480px]">
      <YoriCard showCloseButton={false} />
    </div>
  );
}
