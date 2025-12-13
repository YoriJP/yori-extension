import { InlineSettings } from '@/components/InlineSettings';
import { useState } from 'react';
import { Onboarding } from '@/components/Onboarding';
import { useSettings } from '@/hooks';

export function Options() {
  const { settings, isLoading } = useSettings();
  const [forceTutorial, setForceTutorial] = useState(false);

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
  const shouldShowOnboarding = needsOnboarding || forceTutorial;
  const initialPhase = needsOnboarding ? 'setup' : 'tutorial';

  if (shouldShowOnboarding) {
    const containerWidth = initialPhase === 'tutorial' || forceTutorial ? 'max-w-3xl' : 'max-w-md';
    return (
      <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center p-6 md:p-8">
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
    <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <InlineSettings showBackButton={false} />
      </div>
    </div>
  );
}
