import { useState, useEffect } from 'react';
import { ArrowRight, Eye, EyeOff, ExternalLink, Languages, Key, Check, MousePointerClick } from 'lucide-react';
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

export function Onboarding() {
  const { settings, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [provider, setProvider] = useState<Provider>(settings.provider);

  // Determine which step to show based on what's already configured
  const hasLanguages = !!settings.nativeLanguage && !!settings.learningLanguage;
  const [step, setStep] = useState(hasLanguages ? 2 : 1);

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

  // Auto-close tab after showing success screen
  useEffect(() => {
    if (step === 3) {
      const timer = setTimeout(() => {
        window.close();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [step]);

  const handleContinue = async () => {
    await updateMultiple({
      nativeLanguage,
      learningLanguage,
    });
    setStep(2);
  };

  const handleComplete = async () => {
    await updateMultiple({
      provider,
      googleApiKey: provider === 'google' ? apiKey : settings.googleApiKey,
      openaiApiKey: provider === 'openai' ? apiKey : settings.openaiApiKey,
    });
    setStep(3);
  };

  const currentProviderInfo = providerInfo[provider];
  const hasValidKey = apiKey.trim().length > 0;

  return (
    <div className="font-sans flex flex-col h-full bg-zinc-800 text-zinc-100 rounded-xl overflow-hidden shadow-xl border border-zinc-700">
      {/* Progress indicator */}
      <div className="flex items-center gap-2 px-6 pt-5 pb-3">
        <div className={cn(
          "h-1 flex-1 rounded-full transition-colors",
          step >= 1 ? "bg-white" : "bg-zinc-600"
        )} />
        <div className={cn(
          "h-1 flex-1 rounded-full transition-colors",
          step >= 2 ? "bg-white" : "bg-zinc-600"
        )} />
      </div>

      <div className="flex-1 px-6 py-4">
        {step === 1 && (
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

        {step === 2 && (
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

        {step === 3 && (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
              <Check className="w-8 h-8 text-green-500" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold text-white">You're all set!</h1>
              <p className="text-sm text-zinc-400">
                Click the extension icon to start translating
              </p>
            </div>
            <div className="flex items-center gap-2 text-zinc-500 text-sm">
              <MousePointerClick className="w-4 h-4" />
              <span>Look for the icon in your browser toolbar</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-6 pb-5 pt-2">
        {step === 1 && (
          <Button
            onClick={handleContinue}
            className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl"
          >
            Continue
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        )}
        {step === 2 && (
          <div className="space-y-2">
            <Button
              onClick={handleComplete}
              disabled={!hasValidKey}
              className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Start Translating
            </Button>
            <button
              onClick={() => setStep(1)}
              className="w-full text-sm text-zinc-500 hover:text-zinc-300 py-2"
            >
              Back
            </button>
          </div>
        )}
        {step === 3 && (
          <p className="text-center text-xs text-zinc-500">
            This tab will close automatically...
          </p>
        )}
      </div>
    </div>
  );
}
