import { useState, useEffect } from 'react';
import { ArrowRight, Eye, EyeOff, ExternalLink, Languages, Key } from 'lucide-react';
import { Button, Select, Input } from './ui';
import { useSettings } from '@/hooks';
import { getLanguageOptions, commonLanguages, languages } from '@/lib/lang';
import { providerInfo } from '@/lib/ai';
import { detectSystemLanguage } from '@/lib/types';
import type { LangCode, Provider } from '@/lib/types';
import { cn } from '@/lib/utils';

interface OnboardingProps {
  onComplete: () => void;
}

const providerOptions = [
  { value: 'google', label: 'Google AI' },
  { value: 'openai', label: 'OpenAI' },
];

export function Onboarding({ onComplete }: OnboardingProps) {
  const { settings, updateMultiple } = useSettings();
  const [step, setStep] = useState(1);
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [provider, setProvider] = useState<Provider>(settings.provider);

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

  const handleSaveAndComplete = async () => {
    await updateMultiple({
      nativeLanguage,
      learningLanguage,
      provider,
      googleApiKey: provider === 'google' ? apiKey : settings.googleApiKey,
      openaiApiKey: provider === 'openai' ? apiKey : settings.openaiApiKey,
    });
    onComplete();
  };

  const currentProviderInfo = providerInfo[provider];
  const hasValidKey = apiKey.trim().length > 0;

  const nativeLang = languages[nativeLanguage];
  const learningLang = languages[learningLanguage];

  return (
    <div className="font-sans flex flex-col h-full bg-zinc-900 text-zinc-100 rounded-xl overflow-hidden">
      {/* Progress indicator */}
      <div className="flex items-center gap-2 px-6 pt-5 pb-3">
        <div className={cn(
          "h-1 flex-1 rounded-full transition-colors",
          step >= 1 ? "bg-white" : "bg-zinc-700"
        )} />
        <div className={cn(
          "h-1 flex-1 rounded-full transition-colors",
          step >= 2 ? "bg-white" : "bg-zinc-700"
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
                Tell us what you speak and what you're learning for better translations.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">I speak</label>
                <Select
                  options={prioritizedOptions}
                  value={nativeLanguage}
                  onChange={(v) => setNativeLanguage(v as LangCode)}
                  className="bg-zinc-800 border-zinc-700 text-zinc-100 focus:ring-zinc-600"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">I'm learning</label>
                <Select
                  options={prioritizedOptions}
                  value={learningLanguage}
                  onChange={(v) => setLearningLanguage(v as LangCode)}
                  className="bg-zinc-800 border-zinc-700 text-zinc-100 focus:ring-zinc-600"
                />
              </div>
            </div>

            <div className="bg-zinc-800/50 rounded-lg p-3 text-sm text-zinc-400">
              <span className="text-zinc-300">{nativeLang?.nativeName}</span>
              {' → '}
              <span className="text-zinc-300">{learningLang?.nativeName}</span>
              <span className="text-zinc-500 ml-2">translation pair</span>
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
                Add an API key to power your translations. Choose your preferred provider.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Provider</label>
                <Select
                  options={providerOptions}
                  value={provider}
                  onChange={(v) => setProvider(v as Provider)}
                  className="bg-zinc-800 border-zinc-700 text-zinc-100 focus:ring-zinc-600"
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
                    className="pr-10 bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-600 focus:ring-zinc-600"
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

      {/* Footer */}
      <div className="px-6 pb-5 pt-2">
        {step === 1 ? (
          <Button
            onClick={() => setStep(2)}
            className="w-full h-11 bg-white hover:bg-zinc-200 text-black font-semibold rounded-xl"
          >
            Continue
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        ) : (
          <div className="space-y-2">
            <Button
              onClick={handleSaveAndComplete}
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
      </div>
    </div>
  );
}
