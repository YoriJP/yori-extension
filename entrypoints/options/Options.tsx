import { useState } from 'react';
import { InlineSettings } from '@/components/InlineSettings';
import { Onboarding } from '@/components/Onboarding';
import { TranslatorCard } from '@/components/TranslatorCard';
import { useSettings } from '@/hooks';

export function Options() {
  const { settings, isLoading } = useSettings();
  const [showTranslator, setShowTranslator] = useState(false);

  if (isLoading) {
    return (
      <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center">
        <span className="text-zinc-400">Loading...</span>
      </div>
    );
  }

  const hasApiKey = settings.provider === 'google' 
    ? !!settings.googleApiKey 
    : !!settings.openaiApiKey;
  
  const needsOnboarding = !settings.nativeLanguage || !settings.learningLanguage || !hasApiKey;

  if (needsOnboarding && !showTranslator) {
    return (
      <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Onboarding onComplete={() => setShowTranslator(true)} />
        </div>
      </div>
    );
  }

  if (showTranslator) {
    return (
      <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-[480px] h-[600px] rounded-xl overflow-hidden shadow-xl border border-zinc-800">
          <TranslatorCard 
            showCloseButton={false} 
            onOpenSettings={() => setShowTranslator(false)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <InlineSettings showBackButton={false} />
      </div>
    </div>
  );
}
