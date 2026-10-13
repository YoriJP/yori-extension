import { InlineSettings } from '@/components/InlineSettings';
import { Onboarding } from '@/components/Onboarding';
import { useI18n, useLangAttribute, useSettings, useTheme } from '@/hooks';
import { useEffect, useState } from 'react';

export function Options() {
  const t = useI18n();
  const { settings, isLoading } = useSettings();
  useTheme(settings.theme);
  useLangAttribute();

  useEffect(() => {
    document.title = `Yori - ${t('settings.title')}`;
  }, [t]);
  const [forceTutorial, setForceTutorial] = useState(false);

  if (isLoading) {
    return (
      <div className="font-sans min-h-screen bg-background flex items-center justify-center">
        <span className="text-muted-foreground">{t('common.loading')}</span>
      </div>
    );
  }

  const hasApiKey = !!settings.apiKeys[settings.provider];

  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;
  const shouldShowOnboarding = needsOnboarding || forceTutorial;
  const initialPhase = needsOnboarding ? 'setup' : 'tutorial';

  if (shouldShowOnboarding) {
    const containerWidth = initialPhase === 'tutorial' || forceTutorial ? 'max-w-3xl' : 'max-w-md';
    return (
      <div className="font-sans min-h-screen bg-background flex items-center justify-center p-6 md:p-8">
        <div className={`w-full ${containerWidth} mx-4 md:mx-6`}>
          <Onboarding
            initialPhase={initialPhase}
            onSetupComplete={() => setForceTutorial(true)}
            onTutorialComplete={() => setForceTutorial(false)}
          />
        </div>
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
