import { useEffect } from 'react';
import { TranslatorCard } from '@/components/TranslatorCard';
import { useSettings } from '@/hooks';

export function Popup() {
  const { settings, isLoading, updateSetting } = useSettings();

  useEffect(() => {
    if (!isLoading && !settings.onboardingComplete) {
      updateSetting('onboardingComplete', true);
    }
  }, [isLoading, settings.onboardingComplete]);

  if (isLoading) {
    return (
      <div className="font-sans w-[480px] h-[200px] bg-white dark:bg-zinc-900 flex items-center justify-center">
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

