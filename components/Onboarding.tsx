import { useI18n, useLocale } from '@/hooks';
import {
  checkConnection,
  getAllProviders,
  getModelsForProvider,
  getProviderDisplayInfo,
  isModelTextInput,
} from '@/lib/ai';
import { LocalizedError, describeError } from '@/lib/i18n';
import { getPrioritizedLanguageOptions } from '@/lib/lang';
import { type LangCode, type ProviderId, type Settings, detectSystemLanguage } from '@/lib/types';
import { ExternalLink, Eye, EyeOff } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Button, IconButton, Input, Select } from './ui';

interface OnboardingProps {
  settings: Settings;
  /** Called once the key works. */
  onSubmit: (changes: Partial<Settings>) => Promise<void>;
}

/** Everything Yori needs before its first translation. The rest has defaults and lives in settings. */
export function Onboarding({ settings, onSubmit }: OnboardingProps) {
  const t = useI18n();
  const systemLang = detectSystemLanguage();

  const [nativeLanguage, setNativeLanguage] = useState<LangCode>(
    settings.nativeLanguage ?? systemLang,
  );
  const [learningLanguage, setLearningLanguage] = useState<LangCode>(
    settings.learningLanguage ?? (systemLang === 'en' ? 'ja' : 'en'),
  );
  const [provider, setProvider] = useState<ProviderId>(settings.provider);
  const [model, setModel] = useState(settings.model);
  /** The default model is fine for most keys, but some can only use others. */
  const [canPickModel, setCanPickModel] = useState(false);
  const [apiKey, setApiKey] = useState(settings.apiKeys[settings.provider] ?? '');
  const [showKey, setShowKey] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const languageOptions = getPrioritizedLanguageOptions(useLocale());
  const providerOptions = Object.entries(getAllProviders()).map(([id, { name }]) => ({
    value: id,
    label: name,
  }));
  const { name: providerName, keyUrl } = getProviderDisplayInfo(provider);
  const models = getModelsForProvider(provider);
  const needsModelName = isModelTextInput(provider);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const key = apiKey.trim();
    setIsChecking(true);
    setKeyError(null);
    try {
      await checkConnection({
        provider,
        model: model.trim(),
        apiKey: key,
        baseUrl: settings.baseUrl,
      });
      await onSubmit({
        nativeLanguage,
        learningLanguage,
        provider,
        model: model.trim(),
        apiKeys: { ...settings.apiKeys, [provider]: key },
      });
    } catch (err) {
      setKeyError(describeError(err, t));
      setCanPickModel(!(err instanceof LocalizedError && err.messageKey === 'error.invalidKey'));
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">{t('onboarding.title')}</h1>
      <p className="mt-1.5 text-muted-foreground">{t('onboarding.description')}</p>

      <fieldset
        disabled={isChecking}
        className="card-shadow mt-6 space-y-4 rounded-[22px] bg-surface p-6"
      >
        <div className="grid grid-cols-2 gap-3">
          <Field id="onboard-native-lang" label={t('onboarding.iSpeak')}>
            <Select
              id="onboard-native-lang"
              options={languageOptions}
              value={nativeLanguage}
              onChange={(value) => setNativeLanguage(value as LangCode)}
              className="bg-surface-highlight/60"
            />
          </Field>
          <Field id="onboard-learning-lang" label={t('onboarding.imLearning')}>
            <Select
              id="onboard-learning-lang"
              options={languageOptions}
              value={learningLanguage}
              onChange={(value) => setLearningLanguage(value as LangCode)}
              className="bg-surface-highlight/60"
            />
          </Field>
        </div>

        <Field
          id="onboard-provider"
          label={t('common.provider')}
          hint={provider === 'google' && t('onboarding.googleHint')}
        >
          <Select
            id="onboard-provider"
            options={providerOptions}
            value={provider}
            onChange={(value) => {
              setProvider(value as ProviderId);
              setApiKey(settings.apiKeys[value as ProviderId] ?? '');
              setModel(getModelsForProvider(value)[0]?.id ?? '');
              setCanPickModel(false);
              setKeyError(null);
            }}
            className="bg-surface-highlight/60"
          />
        </Field>

        {(needsModelName || canPickModel) && (
          <Field id="onboard-model" label={t('common.model')}>
            {needsModelName ? (
              <Input
                id="onboard-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={t('common.enterModelName')}
                className="bg-surface-highlight/60"
              />
            ) : (
              <Select
                id="onboard-model"
                options={models.map(({ id, name }) => ({ value: id, label: name }))}
                value={model}
                onChange={setModel}
                className="bg-surface-highlight/60"
              />
            )}
          </Field>
        )}

        <Field
          id="onboard-key"
          label={t('common.apiKey')}
          action={
            keyUrl && (
              <a
                href={keyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[13px] font-medium text-tag-foreground hover:underline"
              >
                {t('common.getKey')} <ExternalLink className="size-3" />
              </a>
            )
          }
        >
          <div className="relative">
            <Input
              id="onboard-key"
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                setKeyError(null);
              }}
              placeholder={t('common.enterApiKey')}
              className="bg-surface-highlight/60 pr-10"
            />
            <IconButton
              icon={showKey ? EyeOff : Eye}
              label={showKey ? t('common.hideApiKey') : t('common.showApiKey')}
              onClick={() => setShowKey(!showKey)}
              className="absolute top-0.5 right-0.5 text-muted-foreground"
            />
          </div>
          {keyError && (
            <p role="alert" className="mt-1.5 text-[13px] text-destructive">
              {keyError}
            </p>
          )}
        </Field>

        <Button
          type="submit"
          variant="action"
          size="lg"
          isLoading={isChecking}
          disabled={!apiKey.trim() || (needsModelName && !model.trim())}
          className="w-full rounded-full text-sm"
        >
          {isChecking ? t('onboarding.checkingKey') : t('onboarding.completeSetup')}
        </Button>
      </fieldset>

      <p className="mt-4 text-[13px] text-pretty text-muted-foreground">
        {t('onboarding.privacy', { provider: providerName })}
      </p>
    </form>
  );
}

interface FieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}

function Field({ id, label, hint, action, children }: FieldProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-[13px] font-medium">
          {label}
        </label>
        {action}
      </div>
      {children}
      {hint && <p className="mt-1.5 text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
