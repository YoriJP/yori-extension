import { InlineSettings } from '@/components/InlineSettings';
import { Onboarding } from '@/components/Onboarding';
import { useSettings } from '@/hooks';

export function Options() {
  const { settings, isLoading } = useSettings();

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

  if (needsOnboarding) {
    return (
      <div className="font-sans min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Onboarding />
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
