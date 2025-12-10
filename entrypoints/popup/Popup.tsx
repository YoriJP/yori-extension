import { useState } from 'react';
import { TranslatorCard } from '@/components/TranslatorCard';
import { Onboarding } from '@/components/Onboarding';
import { useSettings } from '@/hooks';

export function Popup() {
  const { settings, isLoading } = useSettings();
  const [justCompleted, setJustCompleted] = useState(false);

  if (isLoading) {
    return (
      <div className="font-sans w-[480px] h-[200px] bg-zinc-900 flex items-center justify-center">
        <span className="text-zinc-400">Loading...</span>
      </div>
    );
  }

  if (!settings.onboardingComplete && !justCompleted) {
    return (
      <div className="font-sans w-[480px] h-[400px]">
        <Onboarding onComplete={() => setJustCompleted(true)} />
      </div>
    );
  }
 
  return (
    <div className="font-sans w-[480px]">
      <TranslatorCard showCloseButton={false} />
    </div>
  );
}
