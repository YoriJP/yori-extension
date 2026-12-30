import { YoriCard } from '@/components/YoriCard';
import { useI18n, useLangAttribute, useSettings, useTheme } from '@/hooks';
import { getPopupDraft, savePopupDraft } from '@/lib/popup-draft';
import { useEffect, useState } from 'react';

export function Popup() {
  const t = useI18n();
  const { settings, isLoading } = useSettings();
  useTheme(settings.theme);
  useLangAttribute();

  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => {
    getPopupDraft().then(setDraft, () => setDraft(''));
  }, []);

  const hasApiKey = !!settings.apiKeys[settings.provider];

  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;

  useEffect(() => {
    if (!isLoading && needsOnboarding) {
      browser.runtime.openOptionsPage();
      window.close();
    }
  }, [isLoading, needsOnboarding]);

  if (isLoading || needsOnboarding || draft === null) {
    return (
      <div className="font-sans w-[480px] h-[200px] bg-background flex items-center justify-center">
        <span className="text-muted-foreground">{t('common.loading')}</span>
      </div>
    );
  }

  return (
    <div className="font-sans w-[480px]">
      <YoriCard
        initialText={draft}
        translateOnOpen={false}
        onTextChange={savePopupDraft}
        showCloseButton={false}
      />
    </div>
  );
}
