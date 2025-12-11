import { useState, useEffect } from 'react';
import { ArrowRight, Eye, EyeOff, ExternalLink, Languages, Key } from 'lucide-react';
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

export function Onboarding() {
  const { settings, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [provider, setProvider] = useState<Provider>(settings.provider);

  // Determine which step to show based on what's already configured
  const hasLanguages = !!settings.nativeLanguage && !!settings.learningLanguage;
  const hasProviderKey = settings.provider === 'google' ? !!settings.googleApiKey : !!settings.openaiApiKey;
  
  // Phase: setup or tutorial
  const [phase, setPhase] = useState<Phase>(hasLanguages && hasProviderKey ? 'tutorial' : 'setup');
  const [setupStep, setSetupStep] = useState(hasLanguages ? 2 : 1);
  const [tutorialStep, setTutorialStep] = useState(1);

  // Local state for language selection with smart defaults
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
  };

  const handleTutorialNext = () => {
    setTutorialStep(2);
  };

  const handleTutorialComplete = () => {
    window.close();
  };

  const currentProviderInfo = providerInfo[provider];
  const hasValidKey = apiKey.trim().length > 0;

  const tutorialSteps = [
    {
      video: '/videos/select-text.webm',
      title: 'Select text to translate',
      description: 'Highlight any text on a webpage. Yori will appear right next to your selection.',
    },
    {
      video: '/videos/click-toolbar.webm',
      title: 'Open the popup',
      description: 'Click the Yori icon in your browser toolbar to translate or summarize anytime.',
    },
  ];

  return (
    <div className="font-sans flex flex-col h-full bg-zinc-800 text-zinc-100 rounded-xl overflow-hidden shadow-xl border border-zinc-700">
      {phase === 'setup' && (
        <>
          <div className="flex items-center gap-2 px-6 pt-5 pb-3">
            <div className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              setupStep >= 1 ? "bg-white" : "bg-zinc-600"
            )} />
            <div className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              setupStep >= 2 ? "bg-white" : "bg-zinc-600"
            )} />
          </div>

          <div className="flex-1 px-6 py-4">
            {setupStep === 1 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <Languages className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wider">Step 1</span>
                  </div>
                  <h1 className="text-xl font-semibold text-white">Set up your languages</h1>
                  <p className="text-sm text-zinc-400">
                    Tell us what you speak and what you're learning.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300">I speak</label>
                    <Select
                      options={prioritizedOptions}
                      value={nativeLanguage}
                      onChange={(v) => setNativeLanguage(v as LangCode)}
                      className="bg-zinc-900 border-zinc-600 text-zinc-100 focus:ring-zinc-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300">I'm learning</label>
                    <Select
                      options={prioritizedOptions}
                      value={learningLanguage}
                      onChange={(v) => setLearningLanguage(v as LangCode)}
                      className="bg-zinc-900 border-zinc-600 text-zinc-100 focus:ring-zinc-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {setupStep === 2 && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-zinc-400">
                    <Key className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wider">Step 2</span>
                  </div>
                  <h1 className="text-xl font-semibold text-white">Connect your AI</h1>
                  <p className="text-sm text-zinc-400">
                    Add an API key to power your translations.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-zinc-300">Provider</label>
                    <Select
                      options={providerOptions}
                      value={provider}
                      onChange={(v) => setProvider(v as Provider)}
                      className="bg-zinc-900 border-zinc-600 text-zinc-100 focus:ring-zinc-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-zinc-300">API Key</label>
                      <a
                        href={currentProviderInfo.keyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-zinc-500 hover:text-zinc-300 flex items-center gap-1 transition-colors"
                      >
                        Get a key <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="relative">
                      <Input
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={currentProviderInfo.keyPlaceholder}
                        className="pr-10 bg-zinc-900 border-zinc-600 text-zinc-100 placeholder:text-zinc-500 focus:ring-zinc-500"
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
              </div>
            )}
          </div>

          <div className="px-6 pb-5 pt-2">
            {setupStep === 1 && (
              <Button
                onClick={handleContinue}
                className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl"
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            )}
            {setupStep === 2 && (
              <div className="space-y-2">
                <Button
                  onClick={handleComplete}
                  disabled={!hasValidKey}
                  className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Start Translating
                </Button>
                <button
                  onClick={() => setSetupStep(1)}
                  className="w-full text-sm text-zinc-500 hover:text-zinc-300 py-2"
                >
                  Back
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {phase === 'tutorial' && (
        <>
          <div className="flex items-center gap-2 px-6 pt-5 pb-3">
            <div className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              tutorialStep >= 1 ? "bg-white" : "bg-zinc-600"
            )} />
            <div className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              tutorialStep >= 2 ? "bg-white" : "bg-zinc-600"
            )} />
          </div>

          <div className="flex-1 px-6 py-4">
            <h1 className="text-2xl font-semibold text-white mb-6 text-center">
              Yori is Ready!
            </h1>

            <div className="flex gap-6 items-start">
              <div className="flex-shrink-0 w-[280px] rounded-xl overflow-hidden bg-zinc-900 border border-zinc-700">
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

              <div className="flex-1 pt-2">
                <h2 className="text-lg font-semibold text-white mb-2">
                  {tutorialSteps[tutorialStep - 1].title}
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  {tutorialSteps[tutorialStep - 1].description}
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 pb-5 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-500">
                {tutorialStep} of 2
              </span>
              {tutorialStep === 1 ? (
                <Button
                  onClick={handleTutorialNext}
                  className="h-10 px-6 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl"
                >
                  Next
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button
                  onClick={handleTutorialComplete}
                  className="h-10 px-6 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl"
                >
                  Got it!
                </Button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
