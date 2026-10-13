import { useI18n, useLocale, useSettings } from '@/hooks';
import {
  checkConnection,
  getAllProviders,
  getModelsForProvider,
  getProviderDisplayInfo,
  getThinkingConfig,
  isModelTextInput,
} from '@/lib/ai';
import { describeError, getThinkingLabel } from '@/lib/i18n';
import { commonLanguages, getLanguageOptions } from '@/lib/lang';
import { detectSystemLanguage } from '@/lib/types';
import type { LangCode, ProviderId, ThinkingLevel } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ExternalLink, Eye, EyeOff, Key, Languages, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Input, Select } from './ui';

type Phase = 'setup' | 'tutorial';

interface OnboardingProps {
  initialPhase?: Phase;
  onSetupComplete?: () => void;
  onTutorialComplete?: () => void;
}

export function Onboarding({ initialPhase, onSetupComplete, onTutorialComplete }: OnboardingProps) {
  const t = useI18n();
  const locale = useLocale();
  const { settings, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [provider, setProvider] = useState<ProviderId>(settings.provider);
  const [model, setModel] = useState(settings.model);
  const [customModel, setCustomModel] = useState('');
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevel>('default');
  const [checkingKey, setCheckingKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const hasLanguages = !!settings.nativeLanguage && !!settings.learningLanguage;
  const hasProviderKey = !!settings.apiKeys[settings.provider];
  const defaultPhase: Phase =
    initialPhase ?? (hasLanguages && hasProviderKey ? 'tutorial' : 'setup');

  const [phase, setPhase] = useState<Phase>(defaultPhase);
  const [setupStep, setSetupStep] = useState(hasLanguages ? 2 : 1);
  const [tutorialStep, setTutorialStep] = useState(1);

  const systemLang = detectSystemLanguage();
  const defaultLearning = systemLang === 'en' ? 'ja' : 'en';
  const [nativeLanguage, setNativeLanguage] = useState<LangCode>(
    settings.nativeLanguage || systemLang,
  );
  const [learningLanguage, setLearningLanguage] = useState<LangCode>(
    settings.learningLanguage || defaultLearning,
  );

  const allLanguageOptions = getLanguageOptions(locale);
  const prioritizedOptions = [
    ...allLanguageOptions.filter((opt) => commonLanguages.includes(opt.value as LangCode)),
    ...allLanguageOptions.filter((opt) => !commonLanguages.includes(opt.value as LangCode)),
  ];

  const providerOptions = Object.entries(getAllProviders()).map(([id, config]) => ({
    value: id,
    label: config.name,
  }));

  const models = getModelsForProvider(provider);
  const useTextInput = isModelTextInput(provider);

  const providerDisplayInfo = getProviderDisplayInfo(provider);

  useEffect(() => {
    setApiKey(settings.apiKeys[provider] || '');
    setKeyError(null);
  }, [provider, settings.apiKeys]);

  useEffect(() => {
    if (models.length > 0 && !models.some((m) => m.id === model)) {
      setModel(models[0].id);
    }
    if (useTextInput) {
      setCustomModel(model);
    }
  }, [models, model, useTextInput]);

  const handleContinue = async () => {
    await updateMultiple({
      nativeLanguage,
      learningLanguage,
    });
    setSetupStep(2);
  };

  const handleComplete = async () => {
    const finalModel = useTextInput ? customModel : model;
    const key = apiKey.trim();
    setCheckingKey(true);
    setKeyError(null);
    try {
      await checkConnection({
        provider,
        model: finalModel,
        apiKey: key,
        baseUrl: settings.baseUrl,
      });
    } catch (err) {
      setKeyError(describeError(err, t));
      return;
    } finally {
      setCheckingKey(false);
    }

    await updateMultiple({
      provider,
      model: finalModel,
      thinkingLevel: thinkingConfig ? thinkingLevel : 'default',
      apiKeys: {
        ...settings.apiKeys,
        [provider]: key,
      },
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

  const hasValidKey = apiKey.trim().length > 0;

  const thinkingConfig = getThinkingConfig(useTextInput ? customModel : model);

  const thinkingOptions = thinkingConfig
    ? [
        { value: 'default', label: t('common.default') },
        ...Object.keys(thinkingConfig)
          .filter((k) => k !== 'type')
          .map((level) => ({ value: level, label: getThinkingLabel(level, t) })),
      ]
    : [];

  const tutorialSteps = [
    {
      video: browser.runtime.getURL('/videos/select-text.webm'),
      title: t('onboarding.selectTitle'),
      description: t('onboarding.selectDesc'),
    },
    {
      video: browser.runtime.getURL('/videos/click-toolbar.webm'),
      title: t('onboarding.moreTitle'),
      description: t('onboarding.moreDesc'),
    },
  ];

  return (
    <div className="font-sans flex flex-col h-full bg-background text-foreground rounded-lg overflow-hidden border border-border">
      {phase === 'setup' && (
        <div className="flex flex-col h-full max-w-md mx-auto w-full py-8 px-6">
          {/* Progress */}
          <div className="flex items-center gap-2 mb-8">
            <div
              className={cn(
                'h-1 flex-1 rounded-full transition-all',
                setupStep >= 1 ? 'bg-accent' : 'bg-muted',
              )}
            />
            <div
              className={cn(
                'h-1 flex-1 rounded-full transition-all',
                setupStep >= 2 ? 'bg-accent' : 'bg-muted',
              )}
            />
          </div>

          <div className="flex-1 flex flex-col justify-center">
            {setupStep === 1 && (
              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-surface rounded-lg flex items-center justify-center mx-auto mb-4">
                    <Languages className="w-6 h-6 text-accent" />
                  </div>
                  <h1 className="text-2xl font-semibold text-foreground">
                    {t('onboarding.chooseLanguages')}
                  </h1>
                  <p className="text-muted-foreground">{t('onboarding.chooseLanguagesDesc')}</p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="onboard-native-lang"
                      className="text-xs font-medium uppercase tracking-wider text-muted-foreground ml-1"
                    >
                      {t('onboarding.iSpeak')}
                    </label>
                    <Select
                      id="onboard-native-lang"
                      options={prioritizedOptions}
                      value={nativeLanguage}
                      onChange={(v) => setNativeLanguage(v as LangCode)}
                      className="h-11 bg-surface border-border text-foreground rounded-lg"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="onboard-learning-lang"
                      className="text-xs font-medium uppercase tracking-wider text-muted-foreground ml-1"
                    >
                      {t('onboarding.imLearning')}
                    </label>
                    <Select
                      id="onboard-learning-lang"
                      options={prioritizedOptions}
                      value={learningLanguage}
                      onChange={(v) => setLearningLanguage(v as LangCode)}
                      className="h-11 bg-surface border-border text-foreground rounded-lg"
                    />
                  </div>
                </div>

                <Button
                  onClick={handleContinue}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg"
                >
                  {t('onboarding.continue')}
                </Button>
              </div>
            )}

            {setupStep === 2 && (
              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-surface rounded-lg flex items-center justify-center mx-auto mb-4">
                    <Key className="w-6 h-6 text-accent" />
                  </div>
                  <h1 className="text-2xl font-semibold text-foreground">
                    {t('onboarding.apiConfig')}
                  </h1>
                  <p className="text-muted-foreground">{t('onboarding.apiConfigDesc')}</p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="onboard-provider"
                      className="text-xs font-medium uppercase tracking-wider text-muted-foreground ml-1"
                    >
                      {t('common.provider')}
                    </label>
                    <Select
                      id="onboard-provider"
                      options={providerOptions}
                      value={provider}
                      onChange={(v) => setProvider(v as ProviderId)}
                      className="h-11 bg-surface border-border text-foreground rounded-lg"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between ml-1">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        {t('common.apiKey')}
                      </span>
                      {providerDisplayInfo.keyUrl && (
                        <a
                          href={providerDisplayInfo.keyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-accent hover:text-accent/80 flex items-center gap-1 transition-colors"
                        >
                          {t('common.getKey')} <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <div className="relative">
                      <Input
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => {
                          setApiKey(e.target.value);
                          setKeyError(null);
                        }}
                        placeholder={t('common.enterApiKey')}
                        className="h-11 pr-10 bg-surface border-border text-foreground placeholder:text-muted-foreground rounded-lg font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey(!showKey)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="onboard-model"
                      className="text-xs font-medium uppercase tracking-wider text-muted-foreground ml-1"
                    >
                      {t('common.model')}
                    </label>
                    {useTextInput ? (
                      <Input
                        id="onboard-model"
                        type="text"
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        placeholder={t('common.enterModelName')}
                        className="h-11 bg-surface border-border text-foreground rounded-lg"
                      />
                    ) : (
                      <Select
                        id="onboard-model"
                        options={models.map((m) => ({ value: m.id, label: m.name }))}
                        value={model}
                        onChange={setModel}
                        disabled={models.length === 0}
                        className="h-11 bg-surface border-border text-foreground rounded-lg"
                        placeholder={t('common.selectModel')}
                      />
                    )}
                  </div>

                  {thinkingConfig && (
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="onboard-thinking"
                        className="text-xs font-medium uppercase tracking-wider text-muted-foreground ml-1"
                      >
                        {t('common.thinkingLevel')}
                      </label>
                      <Select
                        id="onboard-thinking"
                        options={thinkingOptions}
                        value={thinkingLevel}
                        onChange={(v) => setThinkingLevel(v as ThinkingLevel)}
                        className="h-11 bg-surface border-border text-foreground rounded-lg"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {keyError && <p className="text-sm text-destructive text-center">{keyError}</p>}
                  <Button
                    onClick={handleComplete}
                    disabled={!hasValidKey || checkingKey}
                    className="w-full h-11 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {checkingKey ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> {t('onboarding.checkingKey')}
                      </>
                    ) : (
                      t('onboarding.completeSetup')
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    {t('onboarding.privacy', { provider: providerDisplayInfo.name })}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSetupStep(1)}
                    className="w-full text-sm text-muted-foreground hover:text-foreground py-2 transition-colors"
                  >
                    {t('common.back')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'tutorial' && (
        <div className="flex flex-col h-full bg-background">
          {/* Progress */}
          <div className="flex items-center gap-2 px-6 md:px-14 pt-8 md:pt-12 pb-4">
            {tutorialSteps.map((step, index) => (
              <button
                key={step.title}
                type="button"
                onClick={() => setTutorialStep(index + 1)}
                className={cn(
                  'h-1 flex-1 rounded-full transition-all',
                  tutorialStep >= index + 1 ? 'bg-accent' : 'bg-muted hover:bg-muted/80',
                )}
              />
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 px-6 md:px-14 py-6 flex items-center overflow-hidden">
            <div className="w-full grid md:grid-cols-2 gap-6 md:gap-10 items-start">
              {/* Video */}
              <div className="rounded-lg overflow-hidden bg-surface">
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
                <h2 className="text-2xl md:text-4xl font-semibold text-foreground tracking-tight">
                  {tutorialSteps[tutorialStep - 1].title}
                </h2>
                <p className="text-base md:text-lg text-muted-foreground leading-relaxed">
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
                {t('common.back')}
              </Button>

              {tutorialStep < tutorialSteps.length ? (
                <Button
                  size="lg"
                  onClick={handleTutorialNext}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {t('onboarding.next')}
                </Button>
              ) : (
                <Button
                  size="lg"
                  onClick={handleTutorialComplete}
                  className="bg-accent hover:bg-accent/90 text-accent-foreground"
                >
                  {t('onboarding.getStarted')}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
