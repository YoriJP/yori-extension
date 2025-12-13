import { useState, useEffect } from 'react';
import { Eye, EyeOff, ExternalLink, Languages, Key } from 'lucide-react';
import { Button, Select, Input } from './ui';
import { useSettings } from '@/hooks';
import { getLanguageOptions, commonLanguages } from '@/lib/lang';
import { providerInfo } from '@/lib/ai';
import { detectSystemLanguage } from '@/lib/types';
import type { LangCode, Provider } from '@/lib/types';
import { cn } from '@/lib/utils';

const providerOptions = [
  { value: 'google', label: 'Google AI' },
  { value: 'openai', label: 'OpenAI' },
];

type Phase = 'setup' | 'tutorial';

interface OnboardingProps {
  initialPhase?: Phase;
  onSetupComplete?: () => void;
  onTutorialComplete?: () => void;
}

export function Onboarding({ initialPhase, onSetupComplete, onTutorialComplete }: OnboardingProps) {
  const { settings, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [provider, setProvider] = useState<Provider>(settings.provider);

  const hasLanguages = !!settings.nativeLanguage && !!settings.learningLanguage;
  const hasProviderKey = settings.provider === 'google' ? !!settings.googleApiKey : !!settings.openaiApiKey;
  const defaultPhase: Phase = initialPhase ?? (hasLanguages && hasProviderKey ? 'tutorial' : 'setup');

  const [phase, setPhase] = useState<Phase>(defaultPhase);
  const [setupStep, setSetupStep] = useState(hasLanguages ? 2 : 1);
  const [tutorialStep, setTutorialStep] = useState(1);

  const systemLang = detectSystemLanguage();
  const defaultLearning = systemLang === 'en' ? 'ja' : 'en';
  const [nativeLanguage, setNativeLanguage] = useState<LangCode>(settings.nativeLanguage || systemLang);
  const [learningLanguage, setLearningLanguage] = useState<LangCode>(settings.learningLanguage || defaultLearning);

  const allLanguageOptions = getLanguageOptions();
  const prioritizedOptions = [
    ...allLanguageOptions.filter((opt) => commonLanguages.includes(opt.value as LangCode)),
    ...allLanguageOptions.filter((opt) => !commonLanguages.includes(opt.value as LangCode)),
  ];

  useEffect(() => {
    const key = provider === 'google' ? settings.googleApiKey : settings.openaiApiKey;
    setApiKey(key || '');
  }, [provider, settings.googleApiKey, settings.openaiApiKey]);

  const handleContinue = async () => {
    await updateMultiple({
      nativeLanguage,
      learningLanguage,
    });
    setSetupStep(2);
  };

  const handleComplete = async () => {
    await updateMultiple({
      provider,
      googleApiKey: provider === 'google' ? apiKey : settings.googleApiKey,
      openaiApiKey: provider === 'openai' ? apiKey : settings.openaiApiKey,
    });
    setPhase('tutorial');
    onSetupComplete?.();
  };

  const handleTutorialNext = () => setTutorialStep((prev) => prev + 1);
  const handleTutorialBack = () => setTutorialStep((prev) => prev - 1);

  const handleTutorialComplete = () => {
    if (onTutorialComplete) {
      onTutorialComplete();
      return;
    }
    window.close();
  };

  const currentProviderInfo = providerInfo[provider];
  const hasValidKey = apiKey.trim().length > 0;

  const tutorialSteps = [
    {
      video: browser.runtime.getURL('/videos/select-text.webm'),
      title: 'Select & Translate',
      description: 'Select any text on a webpage and click the Yori icon to get instant translations with context-aware explanations.',
    },
    {
      video: browser.runtime.getURL('/videos/click-toolbar.webm'),
      title: 'More Features',
      description: 'Click the Yori icon in your browser toolbar anytime to translate, polish your writing, or summarize content.',
    },
  ];

  return (
    <div className="font-sans flex flex-col h-full bg-zinc-900 text-zinc-100 rounded-lg overflow-hidden border border-zinc-800">
      {phase === 'setup' && (
        <div className="flex flex-col h-full max-w-md mx-auto w-full py-8 px-6">
          {/* Progress */}
          <div className="flex items-center gap-2 mb-8">
            <div className={cn('h-1 flex-1 rounded-full transition-all', setupStep >= 1 ? 'bg-blue-500' : 'bg-zinc-800')} />
            <div className={cn('h-1 flex-1 rounded-full transition-all', setupStep >= 2 ? 'bg-blue-500' : 'bg-zinc-800')} />
          </div>

          <div className="flex-1 flex flex-col justify-center">
            {setupStep === 1 && (
              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-zinc-800 rounded-lg flex items-center justify-center mx-auto mb-4">
                    <Languages className="w-6 h-6 text-blue-400" />
                  </div>
                  <h1 className="text-2xl font-semibold text-white">Choose Languages</h1>
                  <p className="text-zinc-400">Select your native language and the one you're learning.</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium uppercase tracking-wider text-zinc-500 ml-1">I speak</label>
                    <Select
                      options={prioritizedOptions}
                      value={nativeLanguage}
                      onChange={(v) => setNativeLanguage(v as LangCode)}
                      className="h-11 bg-zinc-800 border-zinc-700 text-zinc-100 rounded-lg"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium uppercase tracking-wider text-zinc-500 ml-1">I'm learning</label>
                    <Select
                      options={prioritizedOptions}
                      value={learningLanguage}
                      onChange={(v) => setLearningLanguage(v as LangCode)}
                      className="h-11 bg-zinc-800 border-zinc-700 text-zinc-100 rounded-lg"
                    />
                  </div>
                </div>

                <Button
                  onClick={handleContinue}
                  className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg"
                >
                  Continue
                </Button>
              </div>
            )}

            {setupStep === 2 && (
              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-zinc-800 rounded-lg flex items-center justify-center mx-auto mb-4">
                    <Key className="w-6 h-6 text-blue-400" />
                  </div>
                  <h1 className="text-2xl font-semibold text-white">API Configuration</h1>
                  <p className="text-zinc-400">Connect your preferred AI provider.</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium uppercase tracking-wider text-zinc-500 ml-1">Provider</label>
                    <Select
                      options={providerOptions}
                      value={provider}
                      onChange={(v) => setProvider(v as Provider)}
                      className="h-11 bg-zinc-800 border-zinc-700 text-zinc-100 rounded-lg"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between ml-1">
                      <label className="text-xs font-medium uppercase tracking-wider text-zinc-500">API Key</label>
                      <a
                        href={currentProviderInfo.keyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors"
                      >
                        Get Key <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="relative">
                      <Input
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={currentProviderInfo.keyPlaceholder}
                        className="h-11 pr-10 bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 rounded-lg font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                      >
                        {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <Button
                    onClick={handleComplete}
                    disabled={!hasValidKey}
                    className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Complete Setup
                  </Button>
                  <button
                    onClick={() => setSetupStep(1)}
                    className="w-full text-sm text-zinc-500 hover:text-zinc-300 py-2 transition-colors"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'tutorial' && (
        <div className="flex flex-col h-full bg-zinc-900">
          {/* Progress */}
          <div className="flex items-center gap-2 px-6 md:px-14 pt-8 md:pt-12 pb-4">
            {tutorialSteps.map((_, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setTutorialStep(index + 1)}
                className={cn(
                  'h-1 flex-1 rounded-full transition-all',
                  tutorialStep >= index + 1 ? 'bg-blue-500' : 'bg-zinc-800 hover:bg-zinc-700'
                )}
              />
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 px-6 md:px-14 py-6 flex items-center overflow-hidden">
            <div className="w-full grid md:grid-cols-2 gap-6 md:gap-10 items-start">
              {/* Video */}
              <div className="rounded-lg overflow-hidden bg-zinc-800">
                <video
                  key={tutorialSteps[tutorialStep - 1].video}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full aspect-[4/3] object-cover"
                >
                  <source src={tutorialSteps[tutorialStep - 1].video} type="video/webm" />
                </video>
              </div>

              {/* Text */}
              <div className="flex flex-col gap-4 md:gap-5 pt-2">
                <h2 className="text-2xl md:text-4xl font-semibold text-white tracking-tight">
                  {tutorialSteps[tutorialStep - 1].title}
                </h2>
                <p className="text-base md:text-lg text-zinc-400 leading-relaxed">
                  {tutorialSteps[tutorialStep - 1].description}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="px-6 md:px-14 pt-4 pb-8 md:pb-12">
            <div className="flex items-center justify-between">
              <Button
                variant="secondary"
                size="lg"
                onClick={handleTutorialBack}
                className={cn(tutorialStep === 1 && 'opacity-0 pointer-events-none')}
              >
                Back
              </Button>

              {tutorialStep < tutorialSteps.length ? (
                <Button
                  size="lg"
                  onClick={handleTutorialNext}
                  className="bg-white hover:bg-zinc-200 text-black"
                >
                  Next
                </Button>
              ) : (
                <Button
                  size="lg"
                  onClick={handleTutorialComplete}
                  className="bg-blue-500 hover:bg-blue-400 text-white"
                >
                  Get Started
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
