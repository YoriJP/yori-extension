import { useEffect } from 'react';
import { TranslatorCard } from '@/components/TranslatorCard';
import { useSettings } from '@/hooks';

export function Popup() {
  const { settings, isLoading } = useSettings();

  const hasApiKey = settings.provider === 'google' 
    ? !!settings.googleApiKey 
    : !!settings.openaiApiKey;
  
  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;

  useEffect(() => {
    if (!isLoading && needsOnboarding) {
      browser.runtime.openOptionsPage();
      window.close();
    }
  }, [isLoading, needsOnboarding]);

  if (isLoading || needsOnboarding) {
    return (
      <div className="font-sans w-[480px] h-[200px] bg-zinc-900 flex items-center justify-center">
        <span className="text-zinc-400">Loading...</span>
      </div>
    );
  }
 
  return (
    <div className="font-sans w-[480px]">
      <TranslatorCard showCloseButton={false} />
    </div>
  );
}
