import { useI18n, useLocale, useSettings } from '@/hooks';
import {
  checkConnection,
  getAllProviders,
  getModelsForProvider,
  getProviderDisplayInfo,
  getThinkingConfig,
  isModelTextInput,
} from '@/lib/ai';
import {
  type MessageKey,
  type Translate,
  describeError,
  getThinkingLabel,
  localeNames,
} from '@/lib/i18n';
import { commonLanguages, getLanguageOptions } from '@/lib/lang';
import {
  type RailPrefs,
  changeRailSettings,
  defaultRailPrefs,
  getRailPrefs,
  watchRailPrefs,
} from '@/lib/rail';
import type {
  InterfaceLocale,
  LangCode,
  ProviderId,
  ResponseStyle,
  Settings,
  ThinkingLevel,
  TranslationFormality,
} from '@/lib/types';
import { cn } from '@/lib/utils';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Key,
  Keyboard,
  Loader2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Input, Select } from './ui';
import { ToggleGroup } from './ui/ToggleGroup';

interface InlineSettingsProps {
  onBack?: () => void;
  showBackButton?: boolean;
  onStart?: () => void;
  /** Rail and shortcut settings use extension-page APIs, so only pages outside the overlay show them. */
  showQuickAccess?: boolean;
}

function getResponseStyleOptions(t: Translate) {
  return [
    { value: 'educational', label: t('settings.educational') },
    { value: 'simple', label: t('settings.simple') },
  ];
}

function getThemeOptions(t: Translate): Array<{ value: Settings['theme']; label: string }> {
  return [
    { value: 'system', label: t('settings.themeSystem') },
    { value: 'light', label: t('settings.themeLight') },
    { value: 'dark', label: t('settings.themeDark') },
  ];
}

function getFormalityOptions(t: Translate) {
  return [
    { value: 'auto', label: t('settings.matchOriginal') },
    { value: 'casual', label: t('settings.casual') },
    { value: 'neutral', label: t('settings.neutral') },
    { value: 'formal', label: t('settings.formal') },
  ];
}

function getInterfaceLocaleOptions(t: Translate) {
  return [
    { value: 'auto', label: t('settings.interfaceLanguageAuto') },
    ...Object.entries(localeNames).map(([value, label]) => ({ value, label })),
  ];
}

export function InlineSettings({
  onBack,
  showBackButton = true,
  onStart,
  showQuickAccess = false,
}: InlineSettingsProps) {
  const t = useI18n();
  const locale = useLocale();
  const { settings, updateSetting, updateMultiple } = useSettings();
  const [showKey, setShowKey] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [checkingKey, setCheckingKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [customModel, setCustomModel] = useState('');

  const languageOptions = getLanguageOptions(locale).filter((opt) =>
    commonLanguages.includes(opt.value as LangCode),
  );

  const providerOptions = Object.entries(getAllProviders()).map(([id, config]) => ({
    value: id,
    label: config.name,
  }));

  const models = getModelsForProvider(settings.provider);
  const useTextInput = isModelTextInput(settings.provider);

  const providerDisplayInfo = getProviderDisplayInfo(settings.provider);

  useEffect(() => {
    setApiKey(settings.apiKeys[settings.provider] || '');
    setKeyError(null);
  }, [settings.provider, settings.apiKeys]);

  useEffect(() => {
    if (useTextInput) {
      setCustomModel(settings.model);
    }
  }, [useTextInput, settings.model]);

  const handleProviderChange = async (provider: ProviderId) => {
    const providerModels = getModelsForProvider(provider);
    const firstModel = providerModels.length > 0 ? providerModels[0] : null;

    await updateMultiple({
      provider,
      model: firstModel?.id ?? settings.model,
    });
  };

  const handleSaveKey = async () => {
    const key = apiKey.trim();
    setCheckingKey(true);
    setKeyError(null);
    try {
      await checkConnection({
        provider: settings.provider,
        // The custom model field saves asynchronously, so check what the user sees.
        model: useTextInput ? customModel : settings.model,
        apiKey: key,
        baseUrl: settings.baseUrl,
      });
    } catch (err) {
      setKeyError(describeError(err, t));
      return;
    } finally {
      setCheckingKey(false);
    }

    await updateSetting('apiKeys', {
      ...settings.apiKeys,
      [settings.provider]: key,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleModelChange = (modelId: string) => {
    updateSetting('model', modelId);
  };

  const handleCustomModelChange = (value: string) => {
    setCustomModel(value);
    updateSetting('model', value);
  };

  const hasKey = !!settings.apiKeys[settings.provider];
  const modelOptions = models.map((m) => ({ value: m.id, label: m.name }));

  const thinkingConfig = getThinkingConfig(settings.model);

  const thinkingOptions = thinkingConfig
    ? [
        { value: 'default', label: t('common.default') },
        ...Object.keys(thinkingConfig)
          .filter((k) => k !== 'type')
          .map((level) => ({ value: level, label: getThinkingLabel(level, t) })),
      ]
    : [];

  return (
    <div className="font-sans flex flex-col h-full bg-background text-foreground">
      <div className="flex items-center gap-3 px-5 py-3 sticky top-0 z-10 bg-background">
        {showBackButton && onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            aria-label={t('common.back')}
            className="-ml-2 h-8 w-8"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <h2 className="text-sm font-medium tracking-tight">{t('settings.title')}</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-5 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                <Key className="w-3 h-3" />
                <span>{t('settings.credentials')}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {hasKey ? (
                  <span className="text-success flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-success shadow-[0_0_6px_var(--color-success)]" />
                    {t('settings.active')}
                  </span>
                ) : (
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-muted" />
                    {t('settings.missing')}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-surface rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="settings-provider"
                  className="text-xs font-medium text-muted-foreground ml-1"
                >
                  {t('common.provider')}
                </label>
                <Select
                  id="settings-provider"
                  options={providerOptions}
                  value={settings.provider}
                  onChange={(v) => handleProviderChange(v as ProviderId)}
                  className="bg-background/50"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between ml-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t('common.apiKey')}
                  </span>
                  {providerDisplayInfo.keyUrl && (
                    <a
                      href={providerDisplayInfo.keyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                    >
                      {t('common.getKey')} <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(e) => {
                        setApiKey(e.target.value);
                        setKeyError(null);
                      }}
                      placeholder={t('common.enterApiKey')}
                      className="pr-9 bg-background/50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      aria-label={showKey ? t('common.hideApiKey') : t('common.showApiKey')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <Button
                    onClick={handleSaveKey}
                    disabled={!apiKey.trim() || checkingKey}
                    size="sm"
                    className={cn(
                      'min-w-[60px]',
                      saved && 'bg-success/10 text-success border border-success/20',
                    )}
                  >
                    {checkingKey ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : saved ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      t('settings.save')
                    )}
                  </Button>
                </div>
                {keyError && <p className="text-xs text-destructive ml-1">{keyError}</p>}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1">
              <Cpu className="w-3 h-3" />
              <span>{t('settings.modelConfig')}</span>
            </div>

            <div className="bg-surface rounded-xl p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="settings-model"
                  className="text-xs font-medium text-muted-foreground ml-1"
                >
                  {t('common.model')}
                </label>

                {useTextInput ? (
                  <Input
                    type="text"
                    value={customModel}
                    onChange={(e) => handleCustomModelChange(e.target.value)}
                    placeholder={t('common.enterModelName')}
                    className="bg-background/50"
                  />
                ) : modelOptions.length === 0 ? (
                  <div className="text-xs text-destructive flex items-center gap-2 bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                    <AlertCircle className="w-4 h-4" />
                    {t('settings.noModels')}
                  </div>
                ) : (
                  <Select
                    id="settings-model"
                    options={modelOptions}
                    value={settings.model}
                    onChange={handleModelChange}
                    className="bg-background/50"
                    placeholder={t('common.selectModel')}
                  />
                )}
              </div>

              {thinkingConfig && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-thinking"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    {t('common.thinkingLevel')}
                  </label>
                  <Select
                    id="settings-thinking"
                    options={thinkingOptions}
                    value={settings.thinkingLevel}
                    onChange={(v) => updateSetting('thinkingLevel', v as ThinkingLevel)}
                    className="bg-background/50"
                  />
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1">
              <Globe className="w-3 h-3" />
              <span>{t('settings.preferences')}</span>
            </div>

            <div className="bg-surface rounded-xl p-4 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-native-lang"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    {t('settings.iSpeak')}
                  </label>
                  <Select
                    id="settings-native-lang"
                    options={languageOptions}
                    value={settings.nativeLanguage ?? 'en'}
                    onChange={(v) => updateSetting('nativeLanguage', v as LangCode)}
                    className="bg-background/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-learning-lang"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    {t('settings.imLearning')}
                  </label>
                  <Select
                    id="settings-learning-lang"
                    options={languageOptions}
                    value={settings.learningLanguage ?? 'en'}
                    onChange={(v) => updateSetting('learningLanguage', v as LangCode)}
                    className="bg-background/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-border/50">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-response-style"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    {t('settings.responseStyle')}
                  </label>
                  <Select
                    id="settings-response-style"
                    options={getResponseStyleOptions(t)}
                    value={settings.responseStyle}
                    onChange={(v) => updateSetting('responseStyle', v as ResponseStyle)}
                    className="bg-background/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="settings-formality"
                    className="text-xs font-medium text-muted-foreground ml-1"
                  >
                    {t('settings.formality')}
                  </label>
                  <Select
                    id="settings-formality"
                    options={getFormalityOptions(t)}
                    value={settings.translationFormality}
                    onChange={(v) =>
                      updateSetting('translationFormality', v as TranslationFormality)
                    }
                    className="bg-background/50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/50">
                <span className="text-xs font-medium text-muted-foreground ml-1">
                  {t('settings.appearance')}
                </span>
                <ToggleGroup
                  options={getThemeOptions(t)}
                  value={settings.theme}
                  onValueChange={(v) => updateSetting('theme', v)}
                  size="sm"
                  className="bg-background/50"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/50">
                <label
                  htmlFor="settings-interface-locale"
                  className="text-xs font-medium text-muted-foreground ml-1"
                >
                  {t('settings.interfaceLanguage')}
                </label>
                <div className="w-40">
                  <Select
                    id="settings-interface-locale"
                    options={getInterfaceLocaleOptions(t)}
                    value={settings.interfaceLocale}
                    onChange={(v) => updateSetting('interfaceLocale', v as InterfaceLocale)}
                    className="bg-background/50"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 pt-2 border-t border-border/50">
                {[
                  {
                    label: t('settings.floatingIcon'),
                    desc: t('settings.floatingIconDesc'),
                    key: 'showIconOnSelection' as const,
                  },
                  {
                    label: t('settings.autoTranslate'),
                    desc: t('settings.autoTranslateDesc'),
                    key: 'autoTranslate' as const,
                  },
                  {
                    label: t('settings.tts'),
                    desc: t('settings.ttsDesc'),
                    key: 'ttsEnabled' as const,
                  },
                ].map((item) => (
                  <ToggleRow
                    key={item.key}
                    label={item.label}
                    desc={item.desc}
                    checked={settings[item.key]}
                    onChange={(checked) => updateSetting(item.key, checked)}
                  />
                ))}
              </div>
            </div>
          </section>

          {showQuickAccess && <QuickAccessSettings />}

          {onStart && (
            <div className="px-1">
              <Button
                onClick={onStart}
                disabled={!hasKey}
                className="w-full h-11 font-semibold text-sm rounded-xl shadow-lg"
              >
                {t('settings.start')}
              </Button>
            </div>
          )}

          <div className="h-4" />
        </div>
      </div>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, desc, checked, onChange }: ToggleRowProps) {
  return (
    <label className="group flex items-center justify-between gap-3 py-3 cursor-pointer">
      <div>
        <div className="text-sm font-medium text-foreground/90 group-hover:text-foreground transition-colors">
          {label}
        </div>
        <div className="text-[11px] text-muted-foreground">{desc}</div>
      </div>
      <div className="relative flex items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <div className="w-9 h-5 bg-surface-highlight rounded-full peer peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-foreground after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary peer-checked:after:bg-primary-foreground" />
      </div>
    </label>
  );
}

interface Shortcut {
  name: string;
  description: string;
  shortcut?: string;
}

function useRailPrefs(): RailPrefs {
  const [prefs, setPrefs] = useState<RailPrefs>(defaultRailPrefs);

  useEffect(() => {
    getRailPrefs().then(setPrefs);
    return watchRailPrefs(setPrefs);
  }, []);

  return prefs;
}

const SHORTCUT_ORDER = ['translate-selection', 'polish-selection', 'summarize-page', 'toggle-rail'];

function shortcutOrder(name = ''): number {
  const index = SHORTCUT_ORDER.indexOf(name);
  return index === -1 ? SHORTCUT_ORDER.length : index;
}

function useShortcuts(): Shortcut[] {
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);

  useEffect(() => {
    const load = () => {
      browser.commands.getAll().then((commands) => {
        setShortcuts(
          commands
            // Names starting with "_" are the browser's own, like opening the popup.
            .filter((command) => command.name && !command.name.startsWith('_'))
            .sort((a, b) => shortcutOrder(a.name) - shortcutOrder(b.name))
            .map((command) => ({
              name: command.name ?? '',
              description: command.description ?? command.name ?? '',
              shortcut: command.shortcut || undefined,
            })),
        );
      });
    };

    load();
    // Shortcuts are changed on the browser's own page, so pick up changes when the user comes back.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  return shortcuts;
}

function openShortcutSettings() {
  const commands = browser.commands as typeof browser.commands & {
    openShortcutSettings?: () => Promise<void>;
  };
  if (commands.openShortcutSettings) {
    commands.openShortcutSettings();
  } else {
    browser.tabs.create({ url: 'chrome://extensions/shortcuts' });
  }
}

const SHORTCUT_LABELS: Record<string, MessageKey> = {
  'translate-selection': 'command.translateSelection',
  'polish-selection': 'command.polishSelection',
  'summarize-page': 'command.summarizePage',
  'toggle-rail': 'command.toggleRail',
};

function QuickAccessSettings() {
  const t = useI18n();
  const prefs = useRailPrefs();
  const shortcuts = useShortcuts();

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1">
        <Keyboard className="w-3 h-3" />
        <span>{t('settings.quickAccess')}</span>
      </div>

      <div className="bg-surface rounded-xl px-4 pb-4 pt-1 flex flex-col">
        <ToggleRow
          label={t('settings.rail')}
          desc={t('settings.railDesc')}
          checked={prefs.enabled}
          onChange={(enabled) => changeRailSettings({ action: 'set-enabled', enabled })}
        />

        {prefs.enabled && prefs.hiddenHosts.length > 0 && (
          <div className="flex flex-col gap-2 pb-3">
            <div className="text-[11px] text-muted-foreground">{t('settings.hiddenSites')}</div>
            <div className="flex flex-wrap gap-1.5">
              {prefs.hiddenHosts.map((host) => (
                <button
                  key={host}
                  type="button"
                  onClick={() => changeRailSettings({ action: 'show-on', host })}
                  className="group/chip inline-flex items-center gap-1 rounded-md bg-background/50 py-1 pl-2 pr-1.5 text-xs text-foreground/90 transition-colors hover:bg-surface-highlight focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  aria-label={t('settings.showRailOn', { host })}
                  title={t('settings.showRailAgain')}
                >
                  {host}
                  <X className="w-3 h-3 text-muted-foreground group-hover/chip:text-foreground" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-0.5 pt-3 border-t border-border/50">
          <span className="text-[11px] text-muted-foreground pb-1">{t('settings.shortcuts')}</span>
          {shortcuts.map((shortcut) => (
            <button
              key={shortcut.name}
              type="button"
              onClick={openShortcutSettings}
              title={t('settings.changeShortcut')}
              className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-surface-highlight focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <span className="text-sm text-foreground/90">
                {shortcut.name in SHORTCUT_LABELS
                  ? t(SHORTCUT_LABELS[shortcut.name])
                  : shortcut.description}
              </span>
              {shortcut.shortcut ? (
                <kbd className="shrink-0 rounded-md bg-background/50 px-1.5 py-0.5 font-sans text-xs text-foreground/90">
                  {shortcut.shortcut}
                </kbd>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground">
                  {t('settings.shortcutNotSet')}
                </span>
              )}
            </button>
          ))}
          <p className="pt-1 text-[11px] text-muted-foreground">{t('settings.shortcutsHint')}</p>
        </div>
      </div>
    </section>
  );
}
